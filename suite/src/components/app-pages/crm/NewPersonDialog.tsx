"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useWorkspace } from "@/components/app/AppShell";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { createPersonAction } from "@/app/app/crm/actions";
import { Dialog, FIELD, FormError, Label } from "./Dialog";
import { Checkbox } from "./Menu";
import { STAGES, STAGE_ORDER, type Stage } from "./model";
import { usePeople } from "./people-store";

/** "New person" dialog, opened by `?new=1` (⌘K → New contact, or the page's button). */
export function NewPersonDialog({ onClose }: { onClose: () => void }) {
  const { companies, owners, showCreated } = usePeople();
  const { user } = useWorkspace();
  const { toast } = useToast();
  const first = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    companyId: "",
    jobTitle: "",
    stage: "lead" as Stage,
    owner: owners.includes(user.name) ? user.name : (owners[0] ?? ""),
    subscribed: false,
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    first.current?.focus();
  }, []);

  const valid = form.firstName.trim().length > 0 && form.email.trim().length > 0;

  return (
    <Dialog label="New person" title="New person" onClose={onClose} busy={pending}>
      <form
        className="mt-5 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid || pending) return;
          setError(null);
          startTransition(async () => {
            const res = await createPersonAction({ ...form, companyId: form.companyId || null });
            if ("error" in res) {
              setError(res.error);
              return;
            }
            toast(`Added ${[form.firstName.trim(), form.lastName.trim()].filter(Boolean).join(" ")}`);
            showCreated(res.id);
          });
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Label text="First name">
            <input ref={first} required maxLength={100} value={form.firstName} onChange={(e) => set("firstName", e.target.value)} placeholder="Jane" className={FIELD} />
          </Label>
          <Label text="Last name">
            <input maxLength={100} value={form.lastName} onChange={(e) => set("lastName", e.target.value)} placeholder="Doe" className={FIELD} />
          </Label>
        </div>
        <Label text="Email">
          <input
            type="email"
            required
            maxLength={254}
            value={form.email}
            onChange={(e) => {
              set("email", e.target.value);
              setError(null);
            }}
            placeholder="jane@company.com"
            className={FIELD}
          />
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Label text="Company">
            <select value={form.companyId} onChange={(e) => set("companyId", e.target.value)} className={FIELD}>
              <option value="">No company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Label>
          <Label text="Job title">
            <input maxLength={150} value={form.jobTitle} onChange={(e) => set("jobTitle", e.target.value)} placeholder="Head of Marketing" className={FIELD} />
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
              <option value="">No owner</option>
              {owners.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </Label>
        </div>
        <label className="mt-1 flex cursor-pointer items-center gap-2 text-[13px] text-[var(--o-ink-2)]">
          <input type="checkbox" className="sr-only" checked={form.subscribed} onChange={(e) => set("subscribed", e.target.checked)} />
          <Checkbox checked={form.subscribed} />
          Subscribed to the newsletter <span className="text-[var(--o-ink-3)]">(they agreed to receive it)</span>
        </label>
        <FormError>{error}</FormError>
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="raised" size="app" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="ink" size="app" disabled={!valid || pending}>
            {pending ? "Creating…" : "Create person"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
