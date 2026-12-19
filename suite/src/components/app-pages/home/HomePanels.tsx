import Link from "next/link";
import { Panel, PanelHead } from "@/components/app/Panel";
import { ShareTable } from "@/components/charts/ShareTable";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { Avatar, LogoMark, RichText, StatusBadge } from "@/components/ui/parts";
import { cn } from "@/lib/cn";
import { formatClock, formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { ACTIVITY } from "@/lib/mock/activity";
import { getWindow, sumBuckets, tableRows } from "@/lib/mock/analytics";
import { CAMPAIGNS, CAMPAIGN_STATUS } from "@/lib/mock/campaigns";
import { DEALS, DEAL_STAGES, OPEN_PIPELINE } from "@/lib/mock/crm";
import { NOW } from "@/lib/mock/now";
import { MODULES, type ModuleId } from "@/lib/modules";
import { ModuleTag } from "@/components/app-pages/crm/fields";

/** Radix step 9 fills for the deal stage tag colors. */
const STAGE_FILL: Record<string, string> = {
  red: "#e5484d",
  purple: "#8e4ec6",
  sky: "#7ce2fe",
  turquoise: "#12a594",
  orange: "#f76a15",
  green: "#30a46c",
};

function PanelLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-1 text-[13px] font-medium text-[var(--o-ink-2)] hover:text-[var(--o-ink)]">
      {children}
      <span aria-hidden className="transition-transform duration-150 group-hover:translate-x-0.5">
        →
      </span>
    </Link>
  );
}

/* ------------------------------------------------------------------ */

const TODAY_ITEMS: Array<{ time: string; module: ModuleId; title: string; meta: string }> = [
  { time: "09:00", module: "social", title: "LinkedIn post", meta: "Six tools, one record" },
  { time: "10:30", module: "email", title: "Campaign sends", meta: "Spring launch to 4,312" },
  { time: "12:00", module: "crm", title: "Demo", meta: "Lumen Labs with Theo Park" },
  { time: "14:00", module: "site", title: "Post goes live", meta: "Field notes: spring" },
  { time: "16:00", module: "seo", title: "Rank check", meta: "120 keywords" },
];

/** "Today" schedule mixing modules, with a now line at the mock time. */
export function TodayPanel() {
  const now = formatClock(NOW);
  return (
    <Panel className="min-w-0">
      <PanelHead title="Today" count="Thu, Dec 17" />
      <ol className="px-5 pb-2">
        {TODAY_ITEMS.map((item, i) => {
          const past = item.time < now;
          const nowHere = past && (TODAY_ITEMS[i + 1]?.time ?? "99") > now;
          return (
            <li key={item.time}>
              <div className={cn("flex items-center gap-3 py-2.5 shadow-[inset_0_-1px_0_var(--o-line)]", past && "opacity-60")}>
                <ModuleIcon module={item.module} size={20} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-[var(--o-ink)]">{item.title}</div>
                  <div className="truncate text-xs text-[var(--o-ink-3)]">{item.meta}</div>
                </div>
                <span className="font-mono text-xs text-[var(--o-ink-2)] tabular-nums">{item.time}</span>
              </div>
              {nowHere && (
                <div className="relative flex h-5 items-center" aria-label={`Now ${now}`}>
                  <span className="h-px flex-1 bg-[var(--o-accent)]/50" />
                  <span className="ml-2 rounded-[6px] bg-[var(--o-accent)] px-1.5 font-mono text-[11px] leading-4 font-medium text-white">{now}</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

export function PipelinePanel() {
  const open = DEAL_STAGES.filter((s) => s.id !== "won").map((s) => {
    const deals = DEALS.filter((d) => d.stage === s.id);
    return { ...s, count: deals.length, amount: deals.reduce((sum, d) => sum + d.amount, 0) };
  });
  const count = open.reduce((s, x) => s + x.count, 0);
  return (
    <Panel className="flex min-w-0 flex-col">
      <PanelHead title="Pipeline">
        <ModuleIcon module="crm" size={16} variant="soft" />
      </PanelHead>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl/8 font-semibold tracking-[-0.02em] tabular-nums">{formatMoney(OPEN_PIPELINE)}</span>
          <span className="text-[13px] text-[var(--o-ink-3)]">open across {count} deals</span>
        </div>
        <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Open pipeline by stage">
          {open.map((s) => (
            <span key={s.id} className="h-full min-w-1" style={{ flexGrow: s.amount, background: STAGE_FILL[s.color] }} title={`${s.label} · ${formatMoney(s.amount)}`} />
          ))}
        </div>
        <ul className="mt-4 space-y-0.5">
          {open.map((s) => (
            <li key={s.id} className="grid h-8 grid-cols-[minmax(0,1fr)_40px_80px] items-center gap-2 text-[13px]">
              <span className="flex items-center gap-2 text-[var(--o-ink-2)]">
                <span className="size-2 rounded-full" style={{ background: STAGE_FILL[s.color] }} />
                {s.label}
              </span>
              <span className="text-right text-[var(--o-ink-3)] tabular-nums">{s.count}</span>
              <span className="text-right font-medium tabular-nums">{formatMoney(s.amount)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-4">
          <PanelLink href="/app/crm/pipeline">Open pipeline</PanelLink>
        </div>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

export function CampaignsPanel() {
  const rows = CAMPAIGNS.slice(0, 4);
  return (
    <Panel className="flex min-w-0 flex-col">
      <PanelHead title="Recent campaigns">
        <ModuleIcon module="email" size={16} variant="soft" />
      </PanelHead>
      <ul className="flex-1">
        {rows.map((c) => {
          const s = CAMPAIGN_STATUS[c.status];
          return (
            <li key={c.id} className="flex h-[60px] items-center gap-3 px-5 shadow-[inset_0_-1px_0_var(--o-line)]">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{c.subject}</div>
                <div className="truncate text-xs text-[var(--o-ink-3)]">
                  {c.list} · {formatNumber(c.recipients)}
                </div>
              </div>
              <StatusBadge tone={s.tone} pulse={s.pulse} compact>
                {s.label}
              </StatusBadge>
              <span className="w-12 text-right text-[13px] font-medium tabular-nums">{c.openRate === null ? "—" : formatPercent(c.openRate)}</span>
            </li>
          );
        })}
      </ul>
      <div className="px-5 py-4">
        <PanelLink href="/app/email">All campaigns</PanelLink>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

export function TopPagesPanel() {
  const visitors = sumBuckets(getWindow("30day").buckets).visitors;
  const rows = tableRows("path", visitors, "30day:0", []).map((r) => ({ key: r.label, label: r.label, count: r.count }));
  return (
    <Panel className="min-w-0 overflow-hidden">
      <PanelHead title="Top pages">
        <ModuleIcon module="analytics" size={16} variant="soft" />
      </PanelHead>
      <ShareTable
        rows={rows}
        head="Path"
        limit={6}
        color={MODULES.analytics.tone}
        footer={
          <div className="flex h-10 items-center px-4">
            <PanelLink href="/app/analytics">More</PanelLink>
          </div>
        }
      />
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

export function ActivityPanel() {
  const today = ACTIVITY.filter((a) => a.at.startsWith("2026-12-17")).sort((a, b) => b.at.localeCompare(a.at));
  const yesterday = ACTIVITY.filter((a) => a.at.startsWith("2026-12-16"))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8 - today.length);
  const groups = [
    { label: "Today", items: today },
    { label: "Yesterday", items: yesterday },
  ];
  return (
    <Panel className="mt-4">
      <PanelHead title="Activity" count={today.length + yesterday.length} />
      <div className="px-5 pt-1 pb-3">
        {groups.map((g) => (
          <section key={g.label} className="pt-3">
            <h3 className="text-xs font-medium text-[var(--o-ink-3)]">{g.label}</h3>
            <ul className="mt-1">
              {g.items.map((a) => (
                <li key={a.id} className="grid grid-cols-[24px_1fr_auto] items-start gap-3 py-2">
                  {a.actor === "MRKT" ? <LogoMark size={24} /> : <Avatar name={a.actor} size={24} />}
                  <p className="min-w-0 pt-0.5 text-[13px] text-[var(--o-ink-2)]">
                    <span className="font-medium text-[var(--o-ink)]">{a.actor}</span> <RichText text={a.text} boldClassName="font-semibold text-[var(--o-ink)]" />{" "}
                    <ModuleTag module={a.module} className="ml-1 align-[1px]" />
                  </p>
                  <span className="pt-1 font-mono text-xs text-[var(--o-ink-3)] tabular-nums">{formatClock(a.at)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Panel>
  );
}
