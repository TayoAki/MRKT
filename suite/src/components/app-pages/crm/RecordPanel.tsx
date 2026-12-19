"use client";

import {
  At,
  Briefcase,
  Buildings,
  Calendar,
  CaretDown,
  CaretUp,
  ClockCounterClockwise,
  CurrencyDollar,
  EnvelopeSimple,
  Globe,
  Hash,
  Kanban,
  ListBullets,
  MapPin,
  Newspaper,
  Note,
  NotePencil,
  PencilSimple,
  Plus,
  Star,
  Tag as TagIcon,
  TextAa,
  Trash,
  UserCircle,
  UsersThree,
  X,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { useWorkspace } from "@/components/app/AppShell";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { Avatar, Favicon, RichText, Tag } from "@/components/ui/parts";
import { cn } from "@/lib/cn";
import { dateLabel, dateTimeLabel, dayKey, timeLabel } from "@/lib/datetime";
import { formatMoney, formatPercent } from "@/lib/format";
import { MODULES } from "@/lib/modules";
import { addNoteAction, deleteNoteAction, emailPersonAction, updateNoteAction } from "@/app/app/crm/actions";
import { addPersonToDealAction } from "@/app/app/crm/pipeline/actions";
import { useConfirm } from "./Dialog";
import { CompanyChip, LinkPill, StageTag, Stars } from "./fields";
import { Menu, MenuItem, MenuLabel, MenuSep } from "./Menu";
import { DEAL_STAGES, STAGES, STAGE_ORDER, fullName, upperFirst, type EmailEntry, type NoteEntry, type PersonDetail, type PersonPatch, type PersonRow, type TimelineEntry } from "./model";
import { usePeople } from "./people-store";

type TabId = "timeline" | "fields" | "emails" | "notes" | "deals";
const TABS: Array<{ id: TabId; label: string; icon: Icon }> = [
  { id: "timeline", label: "Timeline", icon: ClockCounterClockwise },
  { id: "fields", label: "Fields", icon: ListBullets },
  { id: "emails", label: "Emails", icon: EnvelopeSimple },
  { id: "notes", label: "Notes", icon: Note },
  { id: "deals", label: "Deals", icon: Kanban },
];

/**
 * Record side panel (SITE_SPEC 7.2): Twenty's show page in a 480px floating panel, opened by
 * "Open" or `?person=<id>`. Prev/next follow the table's current order.
 */
export function RecordPanel({ onClose }: { onClose: () => void }) {
  const { activePerson, detail, rows, openPerson, update } = usePeople();
  const { workspace } = useWorkspace();
  const { toast } = useToast();
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("timeline");
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [dealMenu, setDealMenu] = useState<HTMLElement | null>(null);
  const [busy, startBusy] = useTransition();

  const p = activePerson!;
  const order = rows.map((x) => x.id);
  const idx = order.indexOf(p.id);
  const prevId = idx > 0 ? order[idx - 1] : null;
  const nextId = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "Escape") return;
      // Leave Esc to whatever sits on top: menus, the command menu, dialogs, text fields.
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.closest("[role=menu]"))) return;
      if (document.querySelector('[aria-label="Command menu"], [aria-modal="true"], [role=menu]')) return;
      // Esc closes the panel first; it does not also clear the table selection.
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const name = fullName(p) || p.email || "Untitled";
  const subtitle = p.jobTitle && p.company ? `${p.jobTitle} at ${p.company.name}` : p.jobTitle || p.company?.name || p.email;

  const startEmail = () =>
    startBusy(async () => {
      const res = await emailPersonAction(p.id);
      if ("error" in res) return toast(res.error);
      router.push(`/app/email/compose?id=${res.campaignId}`);
    });

  const addToDeal = (dealId: string | null) => {
    setDealMenu(null);
    startBusy(async () => {
      const res = await addPersonToDealAction(p.id, dealId);
      if ("error" in res) return toast(res.error);
      toast(dealId ? `Added ${p.firstName || name} to ${res.name}` : `Created ${res.name}`);
      setTab("deals");
    });
  };

  return (
    <aside
      role="dialog"
      aria-label={`${name} record`}
      className="fixed inset-y-2 right-2 z-40 flex w-[480px] max-w-[calc(100vw-16px)] animate-slide-in-right flex-col overflow-hidden rounded-[14px] bg-white text-[13px] text-[#333] shadow-[var(--sh-side)]"
    >
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-[#ebebeb] bg-[#fcfcfc] px-3">
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-7 place-items-center rounded-[8px] text-[#666] hover:bg-black/[0.04]">
          <X size={16} />
        </button>
        <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
          <UsersThree size={16} className="shrink-0 text-[#3a5bc7]" />
          <span className="text-[#999]">People</span>
          <span className="text-[#ccc]">/</span>
          <span className="truncate font-medium">{name}</span>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          {idx >= 0 && (
            <span className="mr-1 text-xs text-[#999] tabular-nums">
              {idx + 1} of {order.length}
            </span>
          )}
          <button
            type="button"
            disabled={!prevId}
            onClick={() => prevId && openPerson(prevId)}
            aria-label="Previous record"
            className="grid size-7 place-items-center rounded-[8px] border border-[#ebebeb] bg-white text-[#666] hover:bg-[#fcfcfc] disabled:opacity-40"
          >
            <CaretUp size={14} />
          </button>
          <button
            type="button"
            disabled={!nextId}
            onClick={() => nextId && openPerson(nextId)}
            aria-label="Next record"
            className="grid size-7 place-items-center rounded-[8px] border border-[#ebebeb] bg-white text-[#666] hover:bg-[#fcfcfc] disabled:opacity-40"
          >
            <CaretDown size={14} />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <header className="px-6 pt-6">
          <Avatar name={name} size={48} />
          <h2 className="mt-3 text-[20px] leading-7 font-semibold text-[#333]">{name}</h2>
          <p className="mt-0.5 text-[13px] text-[#999]">{subtitle}</p>
          <div className="mt-2.5 flex items-center gap-2">
            <StageTag stage={p.stage} />
            <span className="text-xs text-[#999]">Added {dateLabel(p.createdAt, workspace.timezone)}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="raised" size="sm" onClick={startEmail} disabled={busy}>
              <EnvelopeSimple />
              Email
            </Button>
            <Button
              variant="raised"
              size="sm"
              onClick={() => {
                setTab("notes");
                requestAnimationFrame(() => noteRef.current?.focus());
              }}
            >
              <NotePencil />
              Add note
            </Button>
            <Button variant="raised" size="sm" onClick={(e) => setDealMenu(e.currentTarget)} disabled={busy} aria-expanded={!!dealMenu}>
              <Kanban />
              Add to deal
            </Button>
          </div>
        </header>

        <div role="tablist" className="no-scrollbar sticky top-0 z-[1] mt-4 flex gap-4 overflow-x-auto border-b border-[#ebebeb] bg-white px-6 text-[13px]">
          {TABS.map((t) => {
            const count = t.id === "notes" ? detail?.notes.length : t.id === "emails" ? detail?.emails.length : t.id === "deals" ? detail?.deals.length : undefined;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-1.5 font-medium transition-colors",
                  tab === t.id ? "text-[#333] shadow-[inset_0_-2px_0_#333]" : "text-[#999] hover:text-[#666]",
                )}
              >
                <t.icon size={16} />
                {t.label}
                {!!count && <span className="text-[#b3b3b3] tabular-nums">{count}</span>}
              </button>
            );
          })}
        </div>

        <div className="px-6 py-4">
          {tab === "fields" ? (
            <FieldList p={p} update={(patch) => update(p.id, patch)} />
          ) : !detail ? (
            <Loading />
          ) : tab === "timeline" ? (
            <Timeline entries={detail.timeline} name={name} />
          ) : tab === "emails" ? (
            <EmailList emails={detail.emails} p={p} onNew={startEmail} busy={busy} />
          ) : tab === "notes" ? (
            <Notes detail={detail} noteRef={noteRef} />
          ) : (
            <DealList detail={detail} onAdd={(el) => setDealMenu(el)} />
          )}
        </div>
      </div>

      {dealMenu && (
        <Menu anchor={dealMenu} onClose={() => setDealMenu(null)} width={260} label="Add to deal">
          <MenuItem icon={<Plus />} onSelect={() => addToDeal(null)}>
            New deal for {p.company?.name ?? name}
          </MenuItem>
          {detail && detail.companyDeals.length > 0 && (
            <>
              <MenuSep />
              <MenuLabel>Open deals at {p.company?.name}</MenuLabel>
              <div className="max-h-[220px] overflow-y-auto">
                {detail.companyDeals.map((d) => (
                  <MenuItem key={d.id} icon={<Favicon domain={d.company?.domain || d.company?.name || d.name} size={14} />} hint={formatMoney(d.amount, { compact: true })} onSelect={() => addToDeal(d.id)}>
                    {d.name}
                  </MenuItem>
                ))}
              </div>
            </>
          )}
        </Menu>
      )}
    </aside>
  );
}

function Loading() {
  return (
    <div className="space-y-3" aria-label="Loading" aria-busy>
      {[72, 56, 64].map((w, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="size-6 shrink-0 rounded-full bg-[var(--o-ghost)]" />
          <span className="h-3 rounded bg-[var(--o-ghost)]" style={{ width: `${w}%` }} />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */

function Timeline({ entries, name }: { entries: TimelineEntry[]; name: string }) {
  const { workspace } = useWorkspace();
  const tz = workspace.timezone;
  const [now] = useState(() => new Date());
  const today = dayKey(now, tz);
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000), tz);
  const groups = (["Today", "Yesterday", "Earlier"] as const)
    .map((g) => ({
      g,
      list: entries.filter((e) => {
        const k = dayKey(e.at, tz);
        return g === "Today" ? k >= today : g === "Yesterday" ? k === yesterday : k < yesterday;
      }),
    }))
    .filter((x) => x.list.length);
  const firstEdit = entries.find((e) => e.changes)?.id;

  if (!entries.length) return <p className="text-[13px] text-[#999]">No activity yet. Emails, visits, notes and edits show up here.</p>;
  return (
    <div className="space-y-4">
      {groups.map(({ g, list }) => (
        <section key={g}>
          <h3 className="flex items-center gap-3 text-xs font-medium text-[var(--o-ink-3)]">
            {g}
            <span className="h-px flex-1 bg-[#f1f1f1]" />
          </h3>
          <ol className="relative mt-2 space-y-1 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:w-px before:bg-[#ebebeb]">
            {list.map((e) => (e.changes ? <EditRow key={e.id} entry={e} name={name} defaultOpen={e.id === firstEdit} /> : <TimelineRow key={e.id} entry={e} name={name} />))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function TimelineRow({ entry, name }: { entry: TimelineEntry; name: string }) {
  const { workspace } = useWorkspace();
  const text = /^[a-z]/.test(entry.text) ? `${entry.actor} ${entry.text}` : upperFirst(entry.text);
  const showActor = entry.actor && entry.actor !== name && entry.actor !== "MRKT" && !/^[a-z]/.test(entry.text);
  return (
    <li className="relative grid grid-cols-[24px_1fr_auto] items-start gap-3 py-1.5">
      <ModuleIcon module={entry.module} size={24} round className="ring-4 ring-white" />
      <div className="min-w-0 pt-0.5">
        <p className="text-[13px] text-[#333]">
          <RichText text={text} boldClassName="font-medium" />
        </p>
        <p className="text-xs text-[var(--o-ink-3)]">
          {MODULES[entry.module].name}
          {showActor && ` · ${entry.actor}`} · {timeLabel(entry.at, workspace.timezone)}
        </p>
      </div>
      <TimeAgo date={entry.at} className="pt-0.5 text-xs whitespace-nowrap text-[#999]" />
    </li>
  );
}

function EditRow({ entry, name, defaultOpen }: { entry: TimelineEntry; name: string; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const changes = entry.changes ?? [];
  const n = changes.length;
  return (
    <li className="relative grid grid-cols-[24px_1fr_auto] items-start gap-3 py-1.5">
      <span className="grid size-6 place-items-center rounded-full bg-[#f1f1f1] text-[#666] ring-4 ring-white">
        <PencilSimple size={13} />
      </span>
      <div className="min-w-0 pt-0.5">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="group inline-flex flex-wrap items-center gap-1 text-left text-[13px] text-[#666]">
          <span className="font-medium text-[#333]">{entry.actor}</span> updated
          <span className="font-medium text-[#333]">{n === 1 ? changes[0].field : `${n} fields`}</span>
          on {name}
          <span className="grid size-4 place-items-center rounded-[4px] border border-[#ebebeb] text-[#999] group-hover:bg-[#fcfcfc]">
            <CaretDown size={10} className={cn("transition-transform duration-150", open && "rotate-180")} />
          </span>
        </button>
        {open && (
          <div className="mt-2 animate-pop space-y-1.5 rounded-lg border border-[#ebebeb] bg-[#fcfcfc] p-3 text-[12px] [--gap:0ms]">
            {changes.map((c, i) => (
              <div key={i} className="flex flex-wrap items-center gap-1.5">
                <span className="text-[#999]">{c.field}:</span>
                <span className="text-[#666]">{c.from}</span>
                <span className="text-[#b3b3b3]">→</span>
                <span className="font-medium text-[#333]">{c.to}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <TimeAgo date={entry.at} className="pt-0.5 text-xs whitespace-nowrap text-[#999]" />
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Fields (editable)                                                   */
/* ------------------------------------------------------------------ */

function Field({ icon: I, label, children }: { icon: Icon; label: string; children: ReactNode }) {
  return (
    <>
      <dt className="flex h-7 items-center gap-1.5 text-[13px] text-[#999]">
        <I size={16} className="shrink-0" />
        {label}
      </dt>
      <dd className="flex min-h-7 min-w-0 items-center text-[13px] text-[#333]">{children}</dd>
    </>
  );
}

const EMPTY = <span className="text-[#b3b3b3]">Empty</span>;
const HOVER = "-mx-1.5 flex min-h-7 w-[calc(100%+12px)] min-w-0 items-center rounded-[6px] px-1.5 text-left hover:bg-black/[0.03]";

/** Click to edit; Enter or blur saves, Esc cancels. */
function TextValue({ value, display, onSave, placeholder, inputMode, label }: { value: string; display?: ReactNode; onSave: (v: string) => void; placeholder?: string; inputMode?: "numeric" | "email"; label: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const done = useRef(false);
  if (draft === null) {
    return (
      <button type="button" onClick={() => ((done.current = false), setDraft(value))} className={HOVER} aria-label={`Edit ${label}`}>
        <span className="min-w-0 truncate">{value ? (display ?? value) : EMPTY}</span>
      </button>
    );
  }
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save && draft.trim() !== value.trim()) onSave(draft);
    setDraft(null);
  };
  return (
    <input
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(true);
        if (e.key === "Escape") {
          e.stopPropagation();
          finish(false);
        }
      }}
      inputMode={inputMode}
      placeholder={placeholder}
      aria-label={label}
      className="-mx-1.5 h-7 w-[calc(100%+12px)] rounded-[6px] bg-white px-1.5 text-[13px] text-[#333] shadow-[0_2px_4px_rgba(0,0,0,.08)] outline outline-1 outline-[#8da4ef]"
    />
  );
}

function SelectValue({ children, label, menu }: { children: ReactNode; label: string; menu: (close: () => void) => ReactNode }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <button type="button" onClick={(e) => setAnchor(e.currentTarget)} className={HOVER} aria-label={`Edit ${label}`} aria-expanded={!!anchor}>
        {children}
      </button>
      {anchor && (
        <Menu anchor={anchor} onClose={() => setAnchor(null)} width={240} label={label}>
          {menu(() => setAnchor(null))}
        </Menu>
      )}
    </>
  );
}

function TagsValue({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const { tags: known } = usePeople();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const add = () => {
    const t = draft.replace(/\s+/g, " ").trim();
    if (t && !tags.includes(t)) onChange([...tags, t]);
    setDraft("");
    setAdding(false);
  };
  return (
    <span className="flex flex-wrap items-center gap-1 py-1">
      {tags.map((t) => (
        <span key={t} className="group/tag inline-flex h-5 items-center gap-0.5 rounded bg-[#f1f1f1] pr-0.5 pl-1.5 text-[12px] font-medium text-[#666]">
          {t}
          <button type="button" onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="grid size-4 place-items-center rounded-[3px] text-[#999] hover:bg-black/[0.06] hover:text-[#333]">
            <X size={10} weight="bold" />
          </button>
        </span>
      ))}
      {adding ? (
        <>
          <input
            autoFocus
            list="crm-known-tags"
            value={draft}
            maxLength={60}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={add}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
              if (e.key === "Escape") {
                e.stopPropagation();
                setDraft("");
                setAdding(false);
              }
            }}
            placeholder="Tag"
            aria-label="New tag"
            className="h-5 w-28 rounded bg-white px-1.5 text-[12px] outline outline-1 outline-[#8da4ef]"
          />
          <datalist id="crm-known-tags">
            {known.filter((k) => !tags.includes(k) && !k.startsWith("Direct-")).map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
        </>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="inline-flex h-5 items-center gap-0.5 rounded px-1 text-[12px] text-[#999] hover:bg-black/[0.04] hover:text-[#666]">
          <Plus size={12} />
          Add tag
        </button>
      )}
    </span>
  );
}

function FieldList({ p, update }: { p: PersonRow; update: (patch: PersonPatch) => void }) {
  const { companies, owners } = usePeople();
  const { workspace } = useWorkspace();
  return (
    <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-1">
      <Field icon={TextAa} label="First name">
        <TextValue label="First name" value={p.firstName} onSave={(v) => update({ firstName: v.trim() })} />
      </Field>
      <Field icon={TextAa} label="Last name">
        <TextValue label="Last name" value={p.lastName} onSave={(v) => update({ lastName: v.trim() })} />
      </Field>
      <Field icon={At} label="Email">
        <TextValue label="Email" value={p.email} display={<LinkPill>{p.email}</LinkPill>} inputMode="email" onSave={(v) => update({ email: v.trim() })} />
      </Field>
      <Field icon={Buildings} label="Company">
        <SelectValue
          label="Company"
          menu={(close) => (
            <>
              <div className="max-h-[260px] overflow-y-auto">
                {companies.map((c) => (
                  <MenuItem key={c.id} checked={p.companyId === c.id} icon={<Favicon domain={c.domain || c.name} size={14} />} onSelect={() => (update({ companyId: c.id }), close())}>
                    {c.name}
                  </MenuItem>
                ))}
              </div>
              {p.companyId && (
                <>
                  <MenuSep />
                  <MenuItem onSelect={() => (update({ companyId: null }), close())}>No company</MenuItem>
                </>
              )}
            </>
          )}
        >
          {p.company ? <CompanyChip company={p.company} /> : EMPTY}
        </SelectValue>
      </Field>
      <Field icon={Briefcase} label="Job title">
        <TextValue label="Job title" value={p.jobTitle} onSave={(v) => update({ jobTitle: v.trim() })} />
      </Field>
      <Field icon={TagIcon} label="Stage">
        <SelectValue
          label="Stage"
          menu={(close) =>
            STAGE_ORDER.map((s) => (
              <MenuItem key={s} checked={p.stage === s} onSelect={() => (update({ stage: s }), close())}>
                <Tag color={STAGES[s].color}>{STAGES[s].label}</Tag>
              </MenuItem>
            ))
          }
        >
          <StageTag stage={p.stage} />
        </SelectValue>
      </Field>
      <Field icon={CurrencyDollar} label="Lifetime value">
        <TextValue
          label="Lifetime value"
          value={p.value ? String(p.value) : ""}
          display={<span className="tabular-nums">{formatMoney(p.value)}</span>}
          inputMode="numeric"
          onSave={(v) => update({ value: Math.max(0, Math.round(Number(v.replace(/[^0-9.]/g, "")) || 0)) })}
        />
      </Field>
      <Field icon={Star} label="Score">
        <span className="flex h-7 items-center">
          <Stars value={p.score} onPick={(n) => update({ score: n === p.score ? 0 : n })} />
        </span>
      </Field>
      <Field icon={UserCircle} label="Owner">
        <SelectValue
          label="Owner"
          menu={(close) => (
            <>
              {owners.map((o) => (
                <MenuItem key={o} checked={p.owner === o} icon={<Avatar name={o} size={16} />} onSelect={() => (update({ owner: o }), close())}>
                  {o}
                </MenuItem>
              ))}
              {p.owner && (
                <>
                  <MenuSep />
                  <MenuItem onSelect={() => (update({ owner: "" }), close())}>No owner</MenuItem>
                </>
              )}
            </>
          )}
        >
          {p.owner ? (
            <span className="inline-flex items-center gap-1.5">
              <Avatar name={p.owner} size={16} />
              {p.owner}
            </span>
          ) : (
            EMPTY
          )}
        </SelectValue>
      </Field>
      <Field icon={MapPin} label="City">
        <TextValue label="City" value={p.city} onSave={(v) => update({ city: v.trim() })} />
      </Field>
      <Field icon={Globe} label="Country">
        <TextValue label="Country" value={p.country} onSave={(v) => update({ country: v.trim() })} />
      </Field>
      <Field icon={Hash} label="Tags">
        <TagsValue tags={p.tags} onChange={(tags) => update({ tags })} />
      </Field>
      <Field icon={Newspaper} label="Newsletter">
        <SelectValue
          label="Newsletter"
          menu={(close) => (
            <>
              <MenuItem checked={p.subscribed} onSelect={() => (update({ subscribed: true }), close())}>
                Subscribed
              </MenuItem>
              <MenuItem checked={!p.subscribed} onSelect={() => (update({ subscribed: false }), close())}>
                Not subscribed
              </MenuItem>
            </>
          )}
        >
          <Tag color={p.subscribed ? "green" : "gray"}>{p.subscribed ? "Subscribed" : "Not subscribed"}</Tag>
        </SelectValue>
      </Field>
      <Field icon={ClockCounterClockwise} label="Last touch">
        {p.lastTouch ? (
          <span className="truncate">
            {p.lastTouch.label} <span className="text-[#999]">· </span>
            <TimeAgo date={p.lastTouch.at} className="text-[#999]" />
          </span>
        ) : (
          EMPTY
        )}
      </Field>
      <Field icon={Calendar} label="Added">
        {dateLabel(p.createdAt, workspace.timezone)}
      </Field>
    </dl>
  );
}

/* ------------------------------------------------------------------ */
/* Emails                                                              */
/* ------------------------------------------------------------------ */

function EmailList({ emails, p, onNew, busy }: { emails: EmailEntry[]; p: PersonRow; onNew: () => void; busy: boolean }) {
  const { workspace } = useWorkspace();
  const delivered = emails.filter((e) => e.status === "sent");
  const opened = delivered.filter((e) => e.openedAt).length;
  const head = (
    <div className="mb-3 flex items-center gap-2">
      <span className="text-xs text-[#999]">
        {emails.length ? `${emails.length} ${emails.length === 1 ? "email" : "emails"}${delivered.length ? ` · ${formatPercent(opened / delivered.length, 0)} opened` : ""}` : ""}
      </span>
      <Button variant="raised" size="xs" className="ml-auto" onClick={onNew} disabled={busy}>
        <EnvelopeSimple />
        New email
      </Button>
    </div>
  );
  if (!emails.length)
    return (
      <>
        {head}
        <p className="text-[13px] text-[#999]">No emails sent to {p.firstName || "this person"} yet.</p>
      </>
    );
  return (
    <>
      {head}
      <ul className="divide-y divide-[#f1f1f1] rounded-lg border border-[#ebebeb]">
        {emails.map((e) => {
          const state =
            e.status === "bounced"
              ? { label: "Bounced", color: "red" as const }
              : e.status === "failed"
                ? { label: "Failed", color: "red" as const }
                : e.status === "queued"
                  ? { label: "Queued", color: "gray" as const }
                  : e.clickedAt
                    ? { label: "Clicked", color: "blue" as const }
                    : e.openedAt
                      ? { label: "Opened", color: "green" as const }
                      : { label: "Delivered", color: "gray" as const };
          return (
            <li key={e.id} className="flex items-center gap-3 px-3 py-2.5">
              <ModuleIcon module="email" size={20} variant="soft" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{e.subject || "(no subject)"}</p>
                <p className="text-xs text-[#999]">
                  {e.sentAt ? dateTimeLabel(e.sentAt, workspace.timezone) : "Not sent yet"}
                  {e.openCount > 0 && ` · ${e.openCount} ${e.openCount === 1 ? "open" : "opens"}`}
                  {e.clickCount > 0 && ` · ${e.clickCount} ${e.clickCount === 1 ? "click" : "clicks"}`}
                </p>
              </div>
              <Tag color={state.color}>{state.label}</Tag>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Notes                                                               */
/* ------------------------------------------------------------------ */

type NoteOpt = { type: "add"; note: NoteEntry } | { type: "edit"; id: string; body: string } | { type: "delete"; id: string };

function Notes({ detail, noteRef }: { detail: PersonDetail; noteRef: React.RefObject<HTMLTextAreaElement | null> }) {
  const { toast } = useToast();
  const { user } = useWorkspace();
  const [, start] = useTransition();
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [confirmEl, confirm] = useConfirm();
  const p = detail.person;
  const [list, apply] = useOptimistic(detail.notes, (cur: NoteEntry[], a: NoteOpt) =>
    a.type === "add" ? [a.note, ...cur] : a.type === "edit" ? cur.map((n) => (n.id === a.id ? { ...n, body: a.body } : n)) : cur.filter((n) => n.id !== a.id),
  );

  const save = () => {
    const body = draft.trim();
    if (!body) return;
    setDraft("");
    start(async () => {
      apply({ type: "add", note: { id: `tmp-${list.length}`, body, author: user.name, at: new Date() } });
      const res = await addNoteAction(p.id, body);
      if ("error" in res) {
        toast(res.error);
        setDraft(body);
      } else toast("Note added");
    });
  };

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="rounded-lg border border-[#ebebeb] bg-[#fcfcfc] focus-within:border-[#8da4ef]"
      >
        <textarea
          ref={noteRef}
          value={draft}
          maxLength={10_000}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
          }}
          rows={3}
          placeholder={`Add a note about ${p.firstName || "this person"}…`}
          className="block w-full resize-none bg-transparent px-3 pt-2.5 text-[13px] outline-none placeholder:text-[#b3b3b3]"
        />
        <div className="flex items-center justify-end gap-2 px-2 pb-2">
          <span className="mr-auto pl-1 text-[11px] text-[#b3b3b3]">⌘↵ to save</span>
          <Button type="submit" variant="ink" size="sm" disabled={!draft.trim()}>
            Save note
          </Button>
        </div>
      </form>
      <ul className="mt-4 space-y-3">
        {list.map((n) => (
          <li key={n.id} className="group/note rounded-lg border border-[#ebebeb] p-3">
            <div className="flex items-center gap-2 text-xs text-[#999]">
              <Avatar name={n.author} size={16} />
              <span className="font-medium text-[#666]">{n.author}</span>
              <TimeAgo date={n.at} className="ml-auto" />
              {!n.id.startsWith("tmp-") && editing?.id !== n.id && (
                <span className="flex gap-0.5 opacity-0 transition-opacity group-hover/note:opacity-100 focus-within:opacity-100">
                  <button type="button" onClick={() => setEditing({ id: n.id, body: n.body })} aria-label="Edit note" className="grid size-6 place-items-center rounded-[6px] hover:bg-black/[0.04] hover:text-[#333]">
                    <PencilSimple size={13} />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={async () => {
                      if (!(await confirm({ title: "Delete this note?", body: "This can't be undone.", confirmLabel: "Delete", danger: true }))) return;
                      start(async () => {
                        apply({ type: "delete", id: n.id });
                        const res = await deleteNoteAction(n.id);
                        toast("error" in res ? res.error : "Note deleted");
                      });
                    }}
                    className="grid size-6 place-items-center rounded-[6px] hover:bg-black/[0.04] hover:text-[#c0362c]"
                  >
                    <Trash size={13} />
                  </button>
                </span>
              )}
            </div>
            {editing?.id === n.id ? (
              <form
                className="mt-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const body = editing.body.trim();
                  if (!body) return;
                  setEditing(null);
                  if (body === n.body) return;
                  start(async () => {
                    apply({ type: "edit", id: n.id, body });
                    const res = await updateNoteAction(n.id, body);
                    if ("error" in res) toast(res.error);
                  });
                }}
              >
                <textarea
                  autoFocus
                  value={editing.body}
                  maxLength={10_000}
                  onChange={(e) => setEditing({ id: n.id, body: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      setEditing(null);
                    }
                  }}
                  rows={3}
                  aria-label="Edit note"
                  className="block w-full resize-y rounded-md bg-[#fcfcfc] px-2 py-1.5 text-[13px] outline outline-1 outline-[#8da4ef]"
                />
                <div className="mt-2 flex justify-end gap-2">
                  <Button variant="raised" size="xs" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" variant="ink" size="xs" disabled={!editing.body.trim()}>
                    Save
                  </Button>
                </div>
              </form>
            ) : (
              <p className="mt-2 text-[13px] leading-5 break-words whitespace-pre-line">{n.body}</p>
            )}
          </li>
        ))}
        {list.length === 0 && <li className="text-[13px] text-[#999]">No notes yet.</li>}
      </ul>
      {confirmEl}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Deals                                                               */
/* ------------------------------------------------------------------ */

function DealList({ detail, onAdd }: { detail: PersonDetail; onAdd: (el: HTMLElement) => void }) {
  const { workspace } = useWorkspace();
  const deals = useMemo(() => detail.deals, [detail.deals]);
  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <span className="text-xs text-[#999]">{deals.length ? `Point of contact on ${deals.length} ${deals.length === 1 ? "deal" : "deals"}` : ""}</span>
        <Button variant="raised" size="xs" className="ml-auto" onClick={(e) => onAdd(e.currentTarget)}>
          <Plus />
          Add to deal
        </Button>
      </div>
      {deals.length === 0 ? (
        <p className="text-[13px] text-[#999]">No deals yet.</p>
      ) : (
        <ul className="divide-y divide-[#f1f1f1] rounded-lg border border-[#ebebeb]">
          {deals.map((d) => {
            const s = DEAL_STAGES.find((x) => x.id === d.stage)!;
            return (
              <li key={d.id}>
                <Link href={`/app/crm/pipeline?deal=${d.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-[#fcfcfc]">
                  <Favicon domain={d.company?.domain || d.company?.name || d.name} size={16} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.name}</p>
                    <p className="text-xs text-[#999] tabular-nums">
                      {formatMoney(d.amount)}
                      {d.closeDate && ` · closes ${dateLabel(d.closeDate, workspace.timezone)}`}
                    </p>
                  </div>
                  <Tag color={s.color}>{s.label}</Tag>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
