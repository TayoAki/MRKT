"use client";

import { Copy, DotsThree, MagnifyingGlass, PencilSimple, Trash } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { formatDay, formatNumber, formatPercent, formatTime } from "@/lib/format";
import { CAMPAIGNS, CAMPAIGN_STATUS, type Campaign } from "@/lib/mock/campaigns";
import { hashString } from "@/lib/mock/random";
import { EmptyState, Panel, PanelHead } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { StatusBadge } from "@/components/ui/parts";
import { useDismiss, useResetOnHide } from "./useDismiss";

const COLS =
  "grid grid-cols-[minmax(0,1fr)_auto_32px] md:grid-cols-[minmax(0,1fr)_110px_120px_32px] xl:grid-cols-[minmax(0,1fr)_120px_110px_80px_80px_140px_32px] items-center gap-4";

/** MailCheap campaigns table (SITE_SPEC 7.4): whole rows open the composer, "…" opens a row menu. */
export function CampaignsTable() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = q ? CAMPAIGNS.filter((c) => `${c.subject} ${c.list} ${c.status}`.toLowerCase().includes(q)) : CAMPAIGNS;

  return (
    <div className="mt-4 animate-enter" style={{ "--stagger": 2 } as CSSProperties}>
      <Panel className="overflow-hidden">
        <PanelHead title="Campaigns" count={rows.length}>
          <label className="relative hidden sm:block">
            <MagnifyingGlass size={14} className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-[var(--o-ink-3)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search campaigns"
              aria-label="Search campaigns"
              className="h-7 w-[200px] rounded-[9px] bg-[var(--o-field)] pr-2 pl-7 text-[13px] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]"
            />
          </label>
        </PanelHead>

        <div className={cn(COLS, "h-9 px-5 text-xs font-medium text-[var(--o-ink-3)] shadow-[inset_0_-1px_0_var(--o-line)]")}>
          <span>Subject</span>
          <span>Status</span>
          <span className="hidden text-right xl:block">Recipients</span>
          <span className="hidden text-right xl:block">Opens</span>
          <span className="hidden text-right xl:block">Clicks</span>
          <span className="hidden md:block">Date</span>
          <span />
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={<MagnifyingGlass />} title={`No campaigns match "${query}"`}>
            Try a subject, a list name or a status.
          </EmptyState>
        ) : (
          <ul>
            {rows.map((c) => (
              <CampaignRow key={c.id} campaign={c} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function CampaignRow({ campaign: c }: { campaign: Campaign }) {
  const status = CAMPAIGN_STATUS[c.status];
  return (
    <li
      className={cn(
        COLS,
        "group/row relative h-[60px] cursor-pointer px-5 shadow-[inset_0_-1px_0_var(--o-line)] transition-colors last:shadow-none hover:bg-[var(--o-hover)]",
      )}
    >
      <Link href="/app/email/compose" className="absolute inset-0 rounded-[inherit] outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--o-accent)]">
        <span className="sr-only">Open {c.subject}</span>
      </Link>
      <span className="flex min-w-0 items-center gap-3">
        <Thumbnail seed={c.id} />
        <span className="min-w-0">
          <span className="block truncate font-medium text-[var(--o-ink)]">{c.subject}</span>
          <span className="block truncate text-xs text-[var(--o-ink-3)]">{c.list}</span>
        </span>
      </span>
      <span>
        <StatusBadge tone={status.tone} pulse={status.pulse}>
          {status.label}
        </StatusBadge>
      </span>
      <span className="hidden text-right tabular-nums xl:block">{formatNumber(c.recipients)}</span>
      <span className="hidden text-right tabular-nums xl:block">{c.openRate === null ? <Dash /> : formatPercent(c.openRate)}</span>
      <span className="hidden text-right tabular-nums xl:block">{c.clickRate === null ? <Dash /> : formatPercent(c.clickRate)}</span>
      <span className="hidden truncate text-[var(--o-ink-3)] tabular-nums md:block">{dateLabel(c)}</span>
      <RowMenu subject={c.subject} />
    </li>
  );
}

function dateLabel(c: Campaign): string {
  if (c.status === "scheduled") return `${formatDay(c.date)}, ${formatTime(c.date)}`;
  if (c.status === "sending") return `Today, ${formatTime(c.date)}`;
  return formatDay(c.date);
}

function Dash() {
  return <span className="text-[var(--o-ink-4)]">—</span>;
}

/** 64×40 issue thumbnail: a tiny email drawn on an email-tint gradient. */
function Thumbnail({ seed }: { seed: string }) {
  const angle = 115 + (hashString(seed) % 60);
  return (
    <span
      aria-hidden
      className="relative h-10 w-16 shrink-0 overflow-hidden rounded-md outline outline-1 -outline-offset-1 outline-black/10"
      style={{ background: `linear-gradient(${angle}deg, #e6f6eb, #c4ead2 70%, #a9dfbf)` }}
    >
      <span className="absolute top-[7px] left-2 h-[4px] w-8 rounded-full bg-[#00824d]/55" />
      <span className="absolute top-[15px] right-4 left-2 h-[3px] rounded-full bg-[#00824d]/25" />
      <span className="absolute top-[21px] right-6 left-2 h-[3px] rounded-full bg-[#00824d]/25" />
      <span className="absolute top-[28px] left-2 h-[5px] w-5 rounded-[2px] bg-[#0e1318]/75" />
    </span>
  );
}

function RowMenu({ subject }: { subject: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const { toast } = useToast();
  const router = useRouter();
  useDismiss(open, [wrap], close);
  useResetOnHide(close);

  const items = [
    { label: "Edit", icon: PencilSimple, run: () => router.push("/app/email/compose") },
    { label: "Duplicate", icon: Copy, run: () => toast(`Duplicated "${subject}"`) },
    { label: "Delete", icon: Trash, run: () => toast("Campaign deleted"), danger: true },
  ];

  return (
    <div ref={wrap} className="relative z-10 justify-self-end">
      <button
        type="button"
        aria-label="More actions"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-3)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]",
          open && "bg-[var(--o-hover)] text-[var(--o-ink)]",
        )}
      >
        <DotsThree size={18} weight="bold" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-20 mt-1 w-40 animate-pop rounded-[12px] bg-[var(--o-float-face)] p-1 shadow-[var(--sh-o-menu)] backdrop-blur-[24px] [--gap:0ms]"
        >
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                it.run();
              }}
              className={cn(
                "flex h-8 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[13px] hover:bg-[var(--o-hover)]",
                it.danger ? "text-[var(--o-bad)]" : "text-[var(--o-ink)]",
              )}
            >
              <it.icon size={15} />
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
