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
  Hash,
  Kanban,
  ListBullets,
  MapPin,
  Note,
  NotePencil,
  PencilSimple,
  Star,
  Tag as TagIcon,
  UserCircle,
  UsersThree,
  X,
  type Icon,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { Avatar, RichText, Tag } from "@/components/ui/parts";
import { cn } from "@/lib/cn";
import { formatDate, formatDay, formatMoney, formatPercent, formatRelative, formatTime } from "@/lib/format";
import { MAYA_TIMELINE, type TimelineItem } from "@/lib/mock/activity";
import { CAMPAIGNS } from "@/lib/mock/campaigns";
import { DEALS, STAGES, companyById, fullName, type Person } from "@/lib/mock/crm";
import { NOW, at } from "@/lib/mock/now";
import { hashString } from "@/lib/mock/random";
import { MODULES } from "@/lib/modules";
import { CompanyChip, LinkPill, PersonChip, StageTag, Stars } from "./fields";
import { usePeople, type Edit } from "./people-store";

type TabId = "timeline" | "fields" | "emails" | "notes";
const TABS: Array<{ id: TabId; label: string; icon: Icon }> = [
  { id: "timeline", label: "Timeline", icon: ClockCounterClockwise },
  { id: "fields", label: "Fields", icon: ListBullets },
  { id: "emails", label: "Emails", icon: EnvelopeSimple },
  { id: "notes", label: "Notes", icon: Note },
];

/** Timeline for anyone but Maya: built from the record itself. */
function timelineFor(p: Person): TimelineItem[] {
  if (p.id === "p1") return MAYA_TIMELINE;
  const company = companyById(p.companyId);
  const items: TimelineItem[] = [
    { id: "lt", module: p.lastTouch.module, text: `**${p.lastTouch.label}**`, at: p.lastTouch.at, when: "" },
  ];
  const h = hashString(p.id);
  if (p.stage !== "lead") {
    items.push({ id: "e1", module: "email", text: "Opened **Field notes: what we shipped in November**", at: at(-1, 7, 20 + (h % 30)), when: "" });
  }
  items.push({ id: "s1", module: "site", text: `Read **How we replaced six tools with one** from ${company.domain}`, at: at(-3 - (h % 4), 12, 10), when: "" });
  items.push({ id: "c1", module: "crm", text: `Added to the CRM from **${p.lastTouch.module === "seo" ? "organic search" : "the signup form"}**`, at: p.addedAt, when: "" });
  return items.filter((i) => i.at <= "2026-12-17T23:59").sort((a, b) => b.at.localeCompare(a.at));
}

/** The seeded "updated 2 fields" event (Twenty timeline diff card). */
function seededEdit(p: Person): { at: string; changes: Array<{ field: string; from: string; to: string }> } | null {
  if (p.stage === "lead" || p.stage === "subscriber") return null;
  return {
    at: p.id === "p1" ? at(-12, 15, 0) : at(-8 - (hashString(p.id) % 5), 11, 30),
    changes: [
      { field: "Stage", from: p.stage === "opportunity" ? "MQL" : "Lead", to: STAGES[p.stage].label },
      { field: "Owner", from: "—", to: p.owner },
    ],
  };
}

function groupOf(iso: string): "Today" | "Yesterday" | "Earlier" {
  const d = new Date(iso);
  const days = Math.round((new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : "Earlier";
}

type Row =
  | { kind: "item"; at: string; item: TimelineItem }
  | { kind: "edit"; at: string; key: string; actor: string; changes: Array<{ field: string; from: string; to: string }> };

/**
 * Record side panel (SITE_SPEC 7.2): Twenty's show page in a 480px floating panel, opened by
 * "Open" or `?person=<id>`. Prev/next follow the table's current order.
 */
export function RecordPanel({ id, onClose, onNavigate }: { id: string; onClose: () => void; onNavigate: (id: string) => void }) {
  const { people, visible, edits, notes, addNote } = usePeople();
  const { toast } = useToast();
  const p = people.find((x) => x.id === id);
  const [tab, setTab] = useState<TabId>("timeline");
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [noteDraft, setNoteDraft] = useState("");

  const order = (visible.some((x) => x.id === id) ? visible : people).map((x) => x.id);
  const idx = order.indexOf(id);
  const prevId = idx > 0 ? order[idx - 1] : null;
  const nextId = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== "Escape") return;
      // Leave Esc to whatever sits on top: menus, the command menu, dialogs, text fields.
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.closest("[role=menu]"))) return;
      if (document.querySelector('[aria-label="Command menu"], [aria-label="New person"], [role=menu]')) return;
      {
        // Esc closes the panel first; it does not also clear the table selection.
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const rows = useMemo<Row[]>(() => {
    if (!p) return [];
    const list: Row[] = timelineFor(p).map((item) => ({ kind: "item", at: item.at, item }));
    const seeded = seededEdit(p);
    if (seeded) list.push({ kind: "edit", at: seeded.at, key: "seeded", actor: "Ana Ruiz", changes: seeded.changes });
    const mine: Edit[] = edits[p.id] ?? [];
    if (mine.length) list.push({ kind: "edit", at: mine[0].at, key: "session", actor: "You", changes: mine.map((e) => ({ field: e.field, from: e.from, to: e.to })) });
    return list.sort((a, b) => b.at.localeCompare(a.at));
  }, [p, edits]);

  if (!p) return null;
  const company = companyById(p.companyId);
  const name = fullName(p).trim() || "Untitled";
  const personNotes = notes[p.id] ?? [];
  const deal = DEALS.find((d) => d.contactId === p.id) ?? DEALS.find((d) => d.companyId === p.companyId && d.stage !== "won");

  const groups = (["Today", "Yesterday", "Earlier"] as const).map((g) => ({ g, rows: rows.filter((r) => groupOf(r.at) === g) })).filter((x) => x.rows.length);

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
          <span className="mr-1 text-xs text-[#999] tabular-nums">
            {idx + 1} of {order.length}
          </span>
          <button
            type="button"
            disabled={!prevId}
            onClick={() => prevId && onNavigate(prevId)}
            aria-label="Previous record"
            className="grid size-7 place-items-center rounded-[8px] border border-[#ebebeb] bg-white text-[#666] hover:bg-[#fcfcfc] disabled:opacity-40"
          >
            <CaretUp size={14} />
          </button>
          <button
            type="button"
            disabled={!nextId}
            onClick={() => nextId && onNavigate(nextId)}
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
          <p className="mt-0.5 text-[13px] text-[#999]">
            {p.jobTitle || "No title"} at {company.name}
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <StageTag stage={p.stage} />
            <span className="text-xs text-[#999]">Added {formatDate(p.addedAt)}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="raised" size="sm" href="/app/email/compose">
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
            <Button variant="raised" size="sm" onClick={() => toast(deal ? `Added ${p.firstName} to ${deal.name}` : `Created a deal for ${company.name}`)}>
              <Kanban />
              Add to deal
            </Button>
          </div>
        </header>

        <div role="tablist" className="sticky top-0 z-[1] mt-4 flex gap-4 border-b border-[#ebebeb] bg-white px-6 text-[13px]">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                "flex h-10 items-center gap-1.5 font-medium transition-colors",
                tab === t.id ? "text-[#333] shadow-[inset_0_-2px_0_#333]" : "text-[#999] hover:text-[#666]",
              )}
            >
              <t.icon size={16} />
              {t.label}
              {t.id === "notes" && personNotes.length > 0 && <span className="text-[#b3b3b3] tabular-nums">{personNotes.length}</span>}
            </button>
          ))}
        </div>

        <div className="px-6 py-4">
          {tab === "timeline" && (
            <div className="space-y-4">
              {groups.map(({ g, rows: list }) => (
                <section key={g}>
                  <h3 className="flex items-center gap-3 text-xs font-medium text-[var(--o-ink-3)]">
                    {g}
                    <span className="h-px flex-1 bg-[#f1f1f1]" />
                  </h3>
                  <ol className="relative mt-2 space-y-1 before:absolute before:top-3 before:bottom-3 before:left-[11px] before:w-px before:bg-[#ebebeb]">
                    {list.map((r) => (r.kind === "item" ? <TimelineRow key={r.item.id} item={r.item} /> : <EditRow key={r.key} row={r} name={name} />))}
                  </ol>
                </section>
              ))}
            </div>
          )}

          {tab === "fields" && <FieldList p={p} />}

          {tab === "emails" && <EmailList p={p} />}

          {tab === "notes" && (
            <div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!noteDraft.trim()) return;
                  addNote(p.id, noteDraft.trim());
                  setNoteDraft("");
                  toast("Note added");
                }}
                className="rounded-lg border border-[#ebebeb] bg-[#fcfcfc] focus-within:border-[#8da4ef]"
              >
                <textarea
                  ref={noteRef}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
                  }}
                  rows={3}
                  placeholder={`Add a note about ${p.firstName || "this person"}…`}
                  className="block w-full resize-none bg-transparent px-3 pt-2.5 text-[13px] outline-none placeholder:text-[#b3b3b3]"
                />
                <div className="flex items-center justify-end gap-2 px-2 pb-2">
                  <span className="mr-auto pl-1 text-[11px] text-[#b3b3b3]">⌘↵ to save</span>
                  <Button type="submit" variant="ink" size="sm" disabled={!noteDraft.trim()}>
                    Save note
                  </Button>
                </div>
              </form>
              <ul className="mt-4 space-y-3">
                {personNotes.map((n) => (
                  <li key={n.id} className="rounded-lg border border-[#ebebeb] p-3">
                    <div className="flex items-center gap-2 text-xs text-[#999]">
                      <Avatar name={n.author} size={16} />
                      <span className="font-medium text-[#666]">{n.author}</span>
                      <span className="ml-auto">{formatRelative(n.at)}</span>
                    </div>
                    <p className="mt-2 text-[13px] leading-5 whitespace-pre-line">{n.body}</p>
                  </li>
                ))}
                {personNotes.length === 0 && <li className="text-[13px] text-[#999]">No notes yet.</li>}
              </ul>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

function TimelineRow({ item }: { item: TimelineItem }) {
  return (
    <li className="relative grid grid-cols-[24px_1fr_auto] items-start gap-3 py-1.5">
      <ModuleIcon module={item.module} size={24} round className="ring-4 ring-white" />
      <div className="min-w-0 pt-0.5">
        <p className="text-[13px] text-[#333]">
          <RichText text={item.text} boldClassName="font-medium" />
        </p>
        <p className="text-xs text-[var(--o-ink-3)]">
          {MODULES[item.module].name} · {formatTime(item.at)}
        </p>
      </div>
      <span className="pt-0.5 text-xs whitespace-nowrap text-[#999]">{formatRelative(item.at)}</span>
    </li>
  );
}

function EditRow({ row, name }: { row: Extract<Row, { kind: "edit" }>; name: string }) {
  const [open, setOpen] = useState(true);
  const n = row.changes.length;
  return (
    <li className="relative grid grid-cols-[24px_1fr_auto] items-start gap-3 py-1.5">
      <span className="grid size-6 place-items-center rounded-full bg-[#f1f1f1] text-[#666] ring-4 ring-white">
        <PencilSimple size={13} />
      </span>
      <div className="min-w-0 pt-0.5">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="group inline-flex flex-wrap items-center gap-1 text-left text-[13px] text-[#666]">
          <span className="font-medium text-[#333]">{row.actor}</span> updated
          <span className="font-medium text-[#333]">
            {n} field{n === 1 ? "" : "s"}
          </span>
          on {name}
          <span className="grid size-4 place-items-center rounded-[4px] border border-[#ebebeb] text-[#999] group-hover:bg-[#fcfcfc]">
            <CaretDown size={10} className={cn("transition-transform duration-150", open && "rotate-180")} />
          </span>
        </button>
        {open && (
          <div className="mt-2 animate-pop space-y-1.5 rounded-lg border border-[#ebebeb] bg-[#fcfcfc] p-3 text-[12px] [--gap:0ms]">
            {row.changes.map((c, i) => (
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
      <span className="pt-0.5 text-xs whitespace-nowrap text-[#999]">{formatRelative(row.at)}</span>
    </li>
  );
}

function Field({ icon: I, label, children }: { icon: Icon; label: string; children: ReactNode }) {
  return (
    <>
      <dt className="flex h-6 items-center gap-1.5 text-[13px] text-[#999]">
        <I size={16} className="shrink-0" />
        {label}
      </dt>
      <dd className="flex min-h-6 min-w-0 items-center text-[13px] text-[#333]">{children}</dd>
    </>
  );
}

function FieldList({ p }: { p: Person }) {
  const company = companyById(p.companyId);
  return (
    <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2.5">
      <Field icon={At} label="Email">
        <LinkPill>{p.email || "—"}</LinkPill>
      </Field>
      <Field icon={Buildings} label="Company">
        <CompanyChip company={company} />
      </Field>
      <Field icon={Briefcase} label="Job title">
        {p.jobTitle || <span className="text-[#b3b3b3]">Empty</span>}
      </Field>
      <Field icon={TagIcon} label="Stage">
        <StageTag stage={p.stage} />
      </Field>
      <Field icon={CurrencyDollar} label="Lifetime value">
        <span className="tabular-nums">{p.value ? formatMoney(p.value) : <span className="text-[#b3b3b3]">Empty</span>}</span>
      </Field>
      <Field icon={Star} label="Score">
        <Stars value={p.score} />
      </Field>
      <Field icon={UserCircle} label="Owner">
        <PersonChip name={p.owner} />
      </Field>
      <Field icon={MapPin} label="City">
        {p.city}
        {p.country && <span className="ml-1 text-[#999]">{p.country}</span>}
      </Field>
      <Field icon={Hash} label="Tags">
        {p.tags.length ? (
          <span className="flex flex-wrap gap-1">
            {p.tags.map((t) => (
              <Tag key={t} color="gray">
                {t}
              </Tag>
            ))}
          </span>
        ) : (
          <span className="text-[#b3b3b3]">Empty</span>
        )}
      </Field>
      <Field icon={ClockCounterClockwise} label="Last touch">
        <span className="truncate">
          {p.lastTouch.label} <span className="text-[#999]">· {formatRelative(p.lastTouch.at)}</span>
        </span>
      </Field>
      <Field icon={Calendar} label="Added">
        {formatDate(p.addedAt)}
      </Field>
    </dl>
  );
}

function EmailList({ p }: { p: Person }) {
  const sent = CAMPAIGNS.filter((c) => c.status === "sent" || c.status === "sending").filter((c) => c.date >= p.addedAt);
  if (!sent.length) return <p className="text-[13px] text-[#999]">No campaigns sent to {p.firstName || "this person"} yet.</p>;
  return (
    <ul className="divide-y divide-[#f1f1f1] rounded-lg border border-[#ebebeb]">
      {sent.map((c) => {
        const h = hashString(p.id + c.id) / 4294967296;
        const opened = h < (c.openRate ?? 0) + (p.score - 3) * 0.12;
        const clicked = opened && h < (c.clickRate ?? 0) * 3;
        return (
          <li key={c.id} className="flex items-center gap-3 px-3 py-2.5">
            <ModuleIcon module="email" size={20} variant="soft" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{c.subject}</p>
              <p className="text-xs text-[#999]">
                {formatDay(c.date)} · {c.list} · {formatPercent(c.openRate ?? 0)} opened overall
              </p>
            </div>
            <Tag color={clicked ? "blue" : opened ? "green" : "gray"}>{clicked ? "Clicked" : opened ? "Opened" : "Delivered"}</Tag>
          </li>
        );
      })}
    </ul>
  );
}
