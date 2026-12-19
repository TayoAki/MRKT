"use client";

import { X } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { COMPANIES, OWNERS, STAGES, type Stage } from "@/lib/mock/crm";
import { STAGE_ORDER, usePeople } from "./people-store";

const FIELD =
  "h-8 w-full rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none transition-shadow placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]";

function Label({ text, children }: { text: string; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-medium text-[var(--o-ink-2)]">{text}</span>
      {children}
    </label>
  );
}

/** "New person" dialog, opened by `?new=1` (⌘K → New contact, or the page's button). */
export function NewPersonDialog({ onClose }: { onClose: (createdId?: string) => void }) {
  const { add, setFlashId, setView, setQuery, setFilters, setSort } = usePeople();
  const { toast } = useToast();
  const first = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", companyId: "c1", jobTitle: "", stage: "lead" as Stage, owner: "Ana Ruiz" as string });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // The dialog is modal: Esc closes it and nothing underneath.
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const valid = form.firstName.trim().length > 0;

  return (
    <>
      <div className="fixed inset-0 z-40 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={() => onClose()} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="New person"
        className="fixed top-[12vh] left-1/2 z-50 w-[420px] max-w-[calc(100vw-24px)] -translate-x-1/2 animate-pop rounded-[18px] bg-[var(--o-float-face)] p-6 text-[13px] shadow-[var(--sh-o-menu)] backdrop-blur-[28px] [--gap:0ms]"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-[15px] font-semibold text-[var(--o-ink)]">New person</h2>
          <button type="button" onClick={() => onClose()} aria-label="Close" className="-mt-1 -mr-2 grid size-8 shrink-0 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
            <X size={16} />
          </button>
        </div>

        <form
          className="mt-5 grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            const p = add({
              firstName: form.firstName.trim(),
              lastName: form.lastName.trim(),
              email: form.email.trim(),
              companyId: form.companyId,
              jobTitle: form.jobTitle.trim(),
              stage: form.stage,
              owner: form.owner,
            });
            // Show the new row: reset the view so it is visible, then focus it.
            setView("all");
            setQuery("");
            setFilters({ stages: [], owners: [] });
            setSort(null);
            setFlashId(p.id);
            toast(`Added ${[p.firstName, p.lastName].filter(Boolean).join(" ")}`);
            onClose(p.id);
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Label text="First name">
              <input ref={first} required value={form.firstName} onChange={(e) => set("firstName", e.target.value)} placeholder="Jane" className={FIELD} />
            </Label>
            <Label text="Last name">
              <input value={form.lastName} onChange={(e) => set("lastName", e.target.value)} placeholder="Doe" className={FIELD} />
            </Label>
          </div>
          <Label text="Email">
            <input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="jane@company.com" className={FIELD} />
          </Label>
          <div className="grid grid-cols-2 gap-3">
            <Label text="Company">
              <select value={form.companyId} onChange={(e) => set("companyId", e.target.value)} className={FIELD}>
                {COMPANIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Label>
            <Label text="Job title">
              <input value={form.jobTitle} onChange={(e) => set("jobTitle", e.target.value)} placeholder="Head of Marketing" className={FIELD} />
            </Label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Label text="Stage">
              <select value={form.stage} onChange={(e) => set("stage", e.target.value as Stage)} className={FIELD}>
                {STAGE_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {STAGES[s].label}
                  </option>
                ))}
              </select>
            </Label>
            <Label text="Owner">
              <select value={form.owner} onChange={(e) => set("owner", e.target.value)} className={FIELD}>
                {OWNERS.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </Label>
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="raised" size="app" onClick={() => onClose()}>
              Cancel
            </Button>
            <Button type="submit" variant="ink" size="app" disabled={!valid}>
              Create person
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
