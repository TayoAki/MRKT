"use client";

import {
  ArrowSquareOut,
  ChartBar,
  Copy,
  DotsThree,
  EnvelopeSimple,
  MagnifyingGlass,
  PencilSimple,
  Play,
  Plus,
  Prohibit,
  Trash,
  X,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { dateTimeLabel, dayLabel, dayKey, timeLabel } from "@/lib/datetime";
import { formatNumber, formatPercent } from "@/lib/format";
import { hashString } from "@/lib/mock/random";
import { EmptyState, Panel, PanelHead } from "@/components/app/Panel";
import { useWorkspace } from "@/components/app/AppShell";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/parts";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { cancelScheduleAction, deleteCampaignAction, duplicateCampaignAction, resumeCampaignAction } from "@/app/app/email/actions";
import { ConfirmDialog, Dialog } from "./Dialog";
import type { CampaignReport, CampaignRow, CampaignStatus } from "./types";
import { useDismiss, useResetOnHide } from "./useDismiss";

const COLS =
  "grid grid-cols-[minmax(0,1fr)_auto_32px] md:grid-cols-[minmax(0,1fr)_110px_120px_32px] xl:grid-cols-[minmax(0,1fr)_120px_110px_80px_80px_140px_32px] items-center gap-4";

export const CAMPAIGN_STATUS: Record<CampaignStatus, { label: string; tone: "neutral" | "info" | "good" | "warn"; pulse?: boolean }> = {
  draft: { label: "Draft", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "info" },
  sending: { label: "Sending", tone: "info", pulse: true },
  sent: { label: "Sent", tone: "good" },
  paused: { label: "Paused", tone: "warn" },
  canceled: { label: "Canceled", tone: "neutral" },
};

/** MailCheap campaigns table (SITE_SPEC 7.4): whole rows open the composer, "…" opens a row menu. */
export function CampaignsTable({ campaigns, report }: { campaigns: CampaignRow[]; report: CampaignReport | null }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = q ? campaigns.filter((c) => `${c.subject} ${c.audienceLabel} ${c.status}`.toLowerCase().includes(q)) : campaigns;
  const sending = campaigns.some((c) => c.status === "sending");

  // While something is sending, keep the numbers moving.
  useEffect(() => {
    if (!sending) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [sending, router]);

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

        {campaigns.length === 0 ? (
          <EmptyState
            icon={<EnvelopeSimple />}
            title="No campaigns yet"
            action={
              <Button variant="ink" size="app" href="/app/email/compose">
                <Plus weight="bold" />
                New campaign
              </Button>
            }
          >
            Write your first email and send it to your subscribers, or schedule it for later.
          </EmptyState>
        ) : rows.length === 0 ? (
          <EmptyState icon={<MagnifyingGlass />} title={`No campaigns match "${query}"`}>
            Try a subject, a list name or a status.
          </EmptyState>
        ) : (
          <ul>
            {rows.map((c) => (
              <CampaignRowItem key={c.id} campaign={c} />
            ))}
          </ul>
        )}
      </Panel>

      {report && <ReportDialog report={report} onClose={() => router.replace("/app/email", { scroll: false })} />}
    </div>
  );
}

function CampaignRowItem({ campaign: c }: { campaign: CampaignRow }) {
  const { workspace } = useWorkspace();
  const status = CAMPAIGN_STATUS[c.status] ?? CAMPAIGN_STATUS.draft;
  const sent = c.status === "sent" || c.status === "sending" || c.status === "paused";
  return (
    <li
      className={cn(
        COLS,
        "group/row relative h-[60px] cursor-pointer px-5 shadow-[inset_0_-1px_0_var(--o-line)] transition-colors last:shadow-none hover:bg-[var(--o-hover)]",
      )}
    >
      <Link
        href={`/app/email/compose?id=${c.id}`}
        className="absolute inset-0 rounded-[inherit] outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--o-accent)]"
      >
        <span className="sr-only">Open {c.subject || "Untitled campaign"}</span>
      </Link>
      <span className="flex min-w-0 items-center gap-3">
        <Thumbnail seed={c.id} />
        <span className="min-w-0">
          <span className={cn("block truncate font-medium text-[var(--o-ink)]", !c.subject && "text-[var(--o-ink-3)]")}>{c.subject || "Untitled campaign"}</span>
          <span className="block truncate text-xs text-[var(--o-ink-3)]">{c.audienceLabel}</span>
        </span>
      </span>
      <span>
        <StatusBadge tone={status.tone} pulse={status.pulse}>
          {status.label}
        </StatusBadge>
      </span>
      <span className="hidden text-right tabular-nums xl:block">{formatNumber(c.recipients)}</span>
      <span className="hidden text-right tabular-nums xl:block">{!sent || c.openRate === null ? <Dash /> : formatPercent(c.openRate)}</span>
      <span className="hidden text-right tabular-nums xl:block">{!sent || c.clickRate === null ? <Dash /> : formatPercent(c.clickRate)}</span>
      <span className="hidden truncate text-[var(--o-ink-3)] tabular-nums md:block" suppressHydrationWarning>
        {dateText(c, workspace.timezone)}
      </span>
      <RowMenu campaign={c} />
    </li>
  );
}

function dateText(c: CampaignRow, tz: string): string {
  if (c.status === "scheduled" && c.scheduledAt) return dateTimeLabel(c.scheduledAt, tz);
  if (c.status === "sending") {
    const at = c.sentAt ?? c.updatedAt;
    return dayKey(at, tz) === dayKey(new Date(), tz) ? `Today, ${timeLabel(at, tz)}` : dateTimeLabel(at, tz);
  }
  if (c.status === "sent" && c.sentAt) return dayLabel(c.sentAt, tz);
  return dayLabel(c.updatedAt, tz);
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

function RowMenu({ campaign: c }: { campaign: CampaignRow }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "cancel" | null>(null);
  const [pending, start] = useTransition();
  const wrap = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const { toast } = useToast();
  const router = useRouter();
  useDismiss(open, [wrap], close);
  useResetOnHide(() => {
    close();
    setConfirm(null);
  });
  const subject = c.subject || "Untitled campaign";

  const duplicate = () =>
    start(async () => {
      const res = await duplicateCampaignAction(c.id);
      if ("error" in res) return toast(res.error);
      toast(`Duplicated "${subject}"`);
      router.push(`/app/email/compose?id=${res.id}`);
    });

  const resume = () =>
    start(async () => {
      const res = await resumeCampaignAction(c.id);
      if ("error" in res) return toast(res.error);
      toast("Sending to the rest of the audience");
    });

  const run = (kind: "delete" | "cancel") =>
    start(async () => {
      const res = kind === "delete" ? await deleteCampaignAction(c.id) : await cancelScheduleAction(c.id);
      setConfirm(null);
      if ("error" in res) return toast(res.error);
      toast(kind === "delete" ? "Campaign deleted" : "Schedule canceled, it's a draft again");
    });

  const editable = c.status === "draft";
  const items = [
    { label: editable ? "Edit" : "Open", icon: PencilSimple, run: () => router.push(`/app/email/compose?id=${c.id}`) },
    ...(c.status === "sent" || c.status === "sending" || c.status === "paused"
      ? [{ label: "View report", icon: ChartBar, run: () => router.push(`/app/email?report=${c.id}`, { scroll: false }) }]
      : []),
    ...(c.status === "scheduled" ? [{ label: "Cancel schedule", icon: Prohibit, run: () => setConfirm("cancel") }] : []),
    ...(c.status === "paused" ? [{ label: "Resume sending", icon: Play, run: resume }] : []),
    { label: "Duplicate", icon: Copy, run: duplicate },
    ...(c.status === "draft" || c.status === "canceled" ? [{ label: "Delete", icon: Trash, run: () => setConfirm("delete"), danger: true }] : []),
  ];

  return (
    <div ref={wrap} className="relative z-10 justify-self-end">
      <button
        type="button"
        aria-label="More actions"
        aria-expanded={open}
        disabled={pending}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-3)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)] disabled:opacity-50",
          open && "bg-[var(--o-hover)] text-[var(--o-ink)]",
        )}
      >
        <DotsThree size={18} weight="bold" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-20 mt-1 w-44 animate-pop rounded-[12px] bg-[var(--o-float-face)] p-1 shadow-[var(--sh-o-menu)] backdrop-blur-[24px] [--gap:0ms]"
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
                "danger" in it && it.danger ? "text-[var(--o-bad)]" : "text-[var(--o-ink)]",
              )}
            >
              <it.icon size={15} />
              {it.label}
            </button>
          ))}
        </div>
      )}
      {confirm === "delete" && (
        <ConfirmDialog title="Delete this draft?" confirmLabel="Delete" danger pending={pending} onConfirm={() => run("delete")} onClose={() => setConfirm(null)}>
          “{subject}” will be deleted. This can’t be undone.
        </ConfirmDialog>
      )}
      {confirm === "cancel" && (
        <ConfirmDialog title="Cancel the scheduled send?" confirmLabel="Cancel schedule" pending={pending} onConfirm={() => run("cancel")} onClose={() => setConfirm(null)}>
          “{subject}” goes back to drafts and won’t be sent until you send or schedule it again.
        </ConfirmDialog>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

function ReportDialog({ report, onClose }: { report: CampaignReport; onClose: () => void }) {
  const { workspace } = useWorkspace();
  const c = report.campaign;
  const status = CAMPAIGN_STATUS[c.status] ?? CAMPAIGN_STATUS.draft;
  const pct = (v: number | null) => (v === null ? "—" : formatPercent(v));
  const rate = (n: number) => (c.delivered > 0 ? formatPercent(n / c.delivered) : "—");
  const cells: [string, string, string?][] = [
    ["Recipients", formatNumber(c.recipients)],
    ["Delivered", formatNumber(c.delivered), c.recipients ? formatPercent(c.delivered / c.recipients) : undefined],
    ["Opened", formatNumber(c.opened), pct(c.openRate)],
    ["Clicked", formatNumber(c.clicked), pct(c.clickRate)],
    ["Unsubscribed", formatNumber(c.unsubscribed), rate(c.unsubscribed)],
    ["Bounced", formatNumber(c.bounced), c.recipients ? formatPercent(c.bounced / c.recipients) : undefined],
  ];
  return (
    <Dialog onClose={onClose} label={`Report for ${c.subject}`} className="flex max-h-[calc(100dvh-32px)] w-[640px] flex-col p-0">
      <div className="flex shrink-0 items-start gap-3 border-b border-[var(--o-line)] px-6 py-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <StatusBadge tone={status.tone} pulse={status.pulse} compact>
              {status.label}
            </StatusBadge>
            <span className="truncate text-xs text-[var(--o-ink-3)]">
              {c.audienceLabel}
              {c.sentAt && ` · ${dateTimeLabel(c.sentAt, workspace.timezone)}`}
            </span>
          </div>
          <h2 className="mt-1.5 truncate text-[17px] font-semibold tracking-[-0.01em]">{c.subject || "Untitled campaign"}</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close report" className="grid size-8 shrink-0 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
          <X size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <dl className="grid grid-cols-3 gap-px border-b border-[var(--o-line)] bg-[var(--o-line)]">
          {cells.map(([label, value, sub]) => (
            <div key={label} className="bg-white px-5 py-3.5">
              <dt className="text-xs text-[var(--o-ink-3)]">{label}</dt>
              <dd className="mt-1 flex items-baseline gap-2">
                <span className="text-lg font-semibold tracking-tight tabular-nums">{value}</span>
                {sub && <span className="text-xs text-[var(--o-ink-3)] tabular-nums">{sub}</span>}
              </dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-px bg-[var(--o-line)] sm:grid-cols-2">
          <section className="bg-white px-5 py-4">
            <h3 className="text-xs font-medium text-[var(--o-ink-3)]">Top links</h3>
            {report.topLinks.length === 0 ? (
              <p className="mt-2 text-[13px] text-[var(--o-ink-3)]">No clicks yet.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {report.topLinks.map((l) => (
                  <li key={l.url} className="flex items-center gap-3 text-[13px]">
                    <a href={l.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-[var(--o-ink)] hover:underline" title={l.url}>
                      {shortUrl(l.url)}
                    </a>
                    <span className="shrink-0 text-xs text-[var(--o-ink-3)] tabular-nums">
                      {formatNumber(l.people)} {l.people === 1 ? "person" : "people"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="bg-white px-5 py-4">
            <h3 className="text-xs font-medium text-[var(--o-ink-3)]">Latest opens</h3>
            {report.recentOpens.length === 0 ? (
              <p className="mt-2 text-[13px] text-[var(--o-ink-3)]">No opens yet.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {report.recentOpens.map((o, i) => (
                  <li key={`${o.email}-${i}`} className="flex items-center gap-3 text-[13px]">
                    {o.personId ? (
                      <Link href={`/app/crm?person=${o.personId}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                        {o.name}
                      </Link>
                    ) : (
                      <span className="min-w-0 flex-1 truncate font-medium">{o.name}</span>
                    )}
                    <TimeAgo date={o.at} className="shrink-0 text-xs text-[var(--o-ink-3)] tabular-nums" />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        {report.failed > 0 && (
          <p className="border-t border-[var(--o-line)] px-5 py-3 text-xs text-[var(--o-warn)]">
            {formatNumber(report.failed)} {report.failed === 1 ? "email" : "emails"} couldn’t be delivered.
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--o-line)] px-6 py-4">
        {report.postSlug && (
          <Button variant="quiet" size="app" href={`/blog/${report.postSlug}`} target="_blank" className="mr-auto">
            <ArrowSquareOut />
            View on website
          </Button>
        )}
        <Button variant="raised" size="app" href={`/app/email/compose?id=${c.id}`}>
          <EnvelopeSimple />
          Open email
        </Button>
        <Button variant="ink" size="app" onClick={onClose}>
          Done
        </Button>
      </div>
    </Dialog>
  );
}

function shortUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${u.host}${u.pathname === "/" ? "" : u.pathname}`;
  } catch {
    return url;
  }
}
