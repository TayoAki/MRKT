"use client";

import { MagnifyingGlass, Trash, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState, useTransition } from "react";
import { useWorkspace } from "@/components/app/AppShell";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/parts";
import { zonedParts } from "@/lib/datetime";
import { searchContactsAction } from "@/app/app/crm/actions";
import { Dialog, FIELD, FormError, Label } from "./Dialog";
import { Stars } from "./fields";
import { DEAL_STAGES, type CompanyRef, type DealRow, type DealStage } from "./model";

export type DealInput = {
  name: string;
  stage: DealStage;
  amount: number;
  closeDate: string | null;
  companyId: string | null;
  contactId: string | null;
  probability: number;
  owner: string;
};

type Contact = { id: string; name: string; email?: string; company?: string | null };

function toDay(d: Date | null, tz: string): string {
  if (!d) return "";
  const p = zonedParts(d, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Create or edit a deal: name, stage, amount, close date, probability, company, contact, owner. */
export function DealDialog({
  deal,
  defaultStage = "new",
  companies,
  owners,
  onClose,
  onSave,
  onDelete,
}: {
  deal: DealRow | null;
  defaultStage?: DealStage;
  companies: CompanyRef[];
  owners: string[];
  onClose: () => void;
  /** Resolves with an error message, or null when saved. */
  onSave: (input: DealInput, contact: Contact | null) => Promise<string | null>;
  onDelete?: () => void;
}) {
  const { workspace, user } = useWorkspace();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<DealInput>(() => ({
    name: deal?.name ?? "",
    stage: deal?.stage ?? defaultStage,
    amount: deal?.amount ?? 0,
    closeDate: deal ? toDay(deal.closeDate, workspace.timezone) || null : null,
    companyId: deal?.companyId ?? null,
    contactId: deal?.contactId ?? null,
    probability: deal?.probability ?? 2,
    owner: deal?.owner || user.name,
  }));
  const [contact, setContact] = useState<Contact | null>(deal?.contact ?? null);
  const set = <K extends keyof DealInput>(k: K, v: DealInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const ownerOptions = owners.includes(form.owner) || !form.owner ? owners : [form.owner, ...owners];

  return (
    <Dialog label={deal ? "Edit deal" : "New deal"} title={deal ? "Edit deal" : "New deal"} onClose={onClose} busy={pending} width={460}>
      <form
        className="mt-5 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.name.trim() || pending) return;
          setError(null);
          start(async () => {
            const err = await onSave({ ...form, name: form.name.trim() }, contact);
            if (err) setError(err);
          });
        }}
      >
        <Label text="Name">
          <input autoFocus required maxLength={160} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Lumen Labs · Annual" className={FIELD} />
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <Label text="Stage">
            <select value={form.stage} onChange={(e) => set("stage", e.target.value as DealStage)} className={FIELD}>
              {DEAL_STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Label>
          <Label text="Amount ($)">
            <input
              inputMode="numeric"
              value={form.amount ? String(form.amount) : ""}
              onChange={(e) => set("amount", Math.max(0, Math.round(Number(e.target.value.replace(/[^0-9.]/g, "")) || 0)))}
              placeholder="0"
              className={`${FIELD} tabular-nums`}
            />
          </Label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Label text="Close date">
            <input type="date" value={form.closeDate ?? ""} onChange={(e) => set("closeDate", e.target.value || null)} className={FIELD} />
          </Label>
          <div className="grid gap-1.5">
            <span className="text-xs font-medium text-[var(--o-ink-2)]">Probability</span>
            <span className="flex h-8 items-center">
              <Stars value={form.probability} size={16} onPick={(n) => set("probability", n)} />
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Label text="Company">
            <select value={form.companyId ?? ""} onChange={(e) => set("companyId", e.target.value || null)} className={FIELD}>
              <option value="">No company</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Label>
          <Label text="Owner">
            <select value={form.owner} onChange={(e) => set("owner", e.target.value)} className={FIELD}>
              <option value="">No owner</option>
              {ownerOptions.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </Label>
        </div>
        <ContactPicker
          value={contact}
          onChange={(c) => {
            setContact(c);
            set("contactId", c?.id ?? null);
          }}
        />
        <FormError>{error}</FormError>
        <div className="mt-3 flex items-center gap-2">
          {deal && onDelete && (
            <Button variant="quiet" size="app" onClick={onDelete} disabled={pending} className="-ml-2 text-[#c0362c] hover:text-[#c0362c]">
              <Trash />
              Delete
            </Button>
          )}
          <Button variant="raised" size="app" onClick={onClose} disabled={pending} className="ml-auto">
            Cancel
          </Button>
          <Button type="submit" variant="ink" size="app" disabled={!form.name.trim() || pending}>
            {pending ? "Saving…" : deal ? "Save deal" : "Create deal"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Point of contact: shows the person, or a server-backed search to pick one. */
function ContactPicker({ value, onChange }: { value: Contact | null; onChange: (c: Contact | null) => void }) {
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Contact[]>([]);
  const [active, setActive] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    if (!searching) return;
    const n = ++seq.current;
    const t = setTimeout(async () => {
      const res = await searchContactsAction(q);
      if (n !== seq.current) return;
      setResults("ok" in res ? res.people : []);
      setActive(0);
    }, 180);
    return () => clearTimeout(t);
  }, [q, searching]);

  const pick = (c: Contact) => {
    onChange(c);
    setSearching(false);
    setQ("");
  };

  return (
    <div className="grid gap-1.5">
      <span className="text-xs font-medium text-[var(--o-ink-2)]">Point of contact</span>
      {!searching ? (
        <div className="flex h-8 items-center gap-2">
          {value ? (
            <span className="inline-flex h-7 min-w-0 items-center gap-1.5 rounded-[8px] bg-white/70 pr-1 pl-1.5 shadow-[inset_0_0_0_1px_var(--o-line-2)]">
              <Avatar name={value.name} size={18} />
              <span className="truncate font-medium">{value.name}</span>
              <button type="button" onClick={() => onChange(null)} aria-label="Remove contact" className="grid size-5 place-items-center rounded-[5px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
                <X size={12} />
              </button>
            </span>
          ) : (
            <span className="text-[var(--o-ink-3)]">No contact</span>
          )}
          <Button variant="raised" size="sm" onClick={() => setSearching(true)}>
            {value ? "Change" : "Choose"}
          </Button>
        </div>
      ) : (
        <div data-own-escape className="rounded-[10px] bg-white/70 shadow-[inset_0_0_0_1px_var(--o-line-2)]">
          <div className="flex h-8 items-center gap-2 px-2.5 shadow-[inset_0_-1px_0_var(--o-line)]">
            <MagnifyingGlass size={14} className="text-[var(--o-ink-3)]" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((i) => Math.min(i + 1, results.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (results[active]) pick(results[active]);
                } else if (e.key === "Escape") {
                  e.stopPropagation();
                  setSearching(false);
                }
              }}
              placeholder="Search people by name, email or company"
              aria-label="Search people"
              className="h-8 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--o-ink-4)]"
            />
            <button type="button" onClick={() => setSearching(false)} className="text-xs text-[var(--o-ink-3)] hover:text-[var(--o-ink)]">
              Cancel
            </button>
          </div>
          <ul role="listbox" className="max-h-[180px] overflow-y-auto p-1">
            {results.map((c, i) => (
              <li key={c.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(c)}
                  className={`flex h-8 w-full items-center gap-2 rounded-[8px] px-2 text-left ${i === active ? "bg-[var(--o-hover)]" : ""}`}
                >
                  <Avatar name={c.name} size={18} />
                  <span className="truncate font-medium">{c.name}</span>
                  <span className="truncate text-xs text-[var(--o-ink-3)]">{c.company ?? c.email}</span>
                </button>
              </li>
            ))}
            {results.length === 0 && <li className="px-2 py-1.5 text-[13px] text-[var(--o-ink-3)]">No matching people</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
