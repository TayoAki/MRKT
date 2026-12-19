import { CalendarBlank, ChartBar, Kanban, PaperPlaneTilt, Pulse } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { EmptyState, Panel, PanelHead } from "@/components/app/Panel";
import { ShareTable } from "@/components/charts/ShareTable";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { Avatar, LogoMark, RichText, StatusBadge, type StatusTone } from "@/components/ui/parts";
import { cn } from "@/lib/cn";
import { dayKey, dayLabel, zonedParts } from "@/lib/datetime";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { MODULES } from "@/lib/modules";
import { ModuleTag } from "@/components/app-pages/crm/fields";
import { DEAL_STAGES, lowerFirst, startsWithVerb } from "@/components/app-pages/crm/model";
import type { HomeActivity, HomeCampaign, HomeData } from "./types";

/** Radix step 9 fills for the deal stage tag colors. */
const STAGE_FILL: Record<string, string> = {
  red: "#e5484d",
  purple: "#8e4ec6",
  sky: "#7ce2fe",
  turquoise: "#12a594",
  orange: "#f76a15",
  green: "#30a46c",
  gray: "#9aa2ac",
};

function clock(d: Date, tz: string): string {
  const p = zonedParts(d, tz);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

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

const linkAction = (href: string, text: string) => (
  <Link href={href} className="inline-flex h-7 items-center rounded-[8px] bg-[var(--o-raised)] px-2.5 text-[0.8rem] font-medium shadow-[var(--sh-o-raised)] hover:bg-white">
    {text}
  </Link>
);

/* ------------------------------------------------------------------ */

/** "Today": scheduled work across modules, with a now line at the current time. */
export function TodayPanel({ today, tz }: { today: HomeData["today"]; tz: string }) {
  const now = clock(today.now, tz);
  const items = today.items.map((item) => ({ ...item, time: clock(item.at, tz), past: item.at.getTime() <= today.now.getTime() }));
  return (
    <Panel className="min-w-0">
      <PanelHead title="Today" count={today.label} />
      {items.length === 0 ? (
        <EmptyState icon={<CalendarBlank />} title="Nothing scheduled today" action={linkAction("/app/social?compose=1", "Schedule a social post")}>
          Scheduled social posts, campaign sends, website posts and deals closing today show up here.
        </EmptyState>
      ) : (
        <ol className="px-5 pb-2">
          {!items[0].past && <NowLine now={now} />}
          {items.map((item, i) => {
            const nowHere = item.past && !(items[i + 1]?.past ?? false);
            return (
              <li key={item.id}>
                <Link href={item.href} className={cn("flex items-center gap-3 py-2.5 shadow-[inset_0_-1px_0_var(--o-line)] hover:opacity-100", item.past && "opacity-60")}>
                  <ModuleIcon module={item.module} size={20} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-[var(--o-ink)]">{item.title}</div>
                    <div className="truncate text-xs text-[var(--o-ink-3)]">{item.meta}</div>
                  </div>
                  <span className="font-mono text-xs text-[var(--o-ink-2)] tabular-nums">{item.time}</span>
                </Link>
                {nowHere && <NowLine now={now} />}
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

function NowLine({ now }: { now: string }) {
  return (
    <div className="relative flex h-5 items-center" aria-label={`Now ${now}`}>
      <span className="h-px flex-1 bg-[var(--o-accent)]/50" />
      <span className="ml-2 rounded-[6px] bg-[var(--o-accent)] px-1.5 font-mono text-[11px] leading-4 font-medium text-white">{now}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function PipelinePanel({ pipeline }: { pipeline: HomeData["pipeline"] }) {
  const stages = pipeline.stages.map((s) => ({ ...s, ...DEAL_STAGES.find((d) => d.id === s.id)! }));
  return (
    <Panel className="flex min-w-0 flex-col">
      <PanelHead title="Pipeline">
        <ModuleIcon module="crm" size={16} variant="soft" />
      </PanelHead>
      {pipeline.count === 0 ? (
        <EmptyState icon={<Kanban />} title="No open deals" action={linkAction("/app/crm/pipeline?new=1", "New deal")}>
          Deals you add to the pipeline are summed here by stage.
        </EmptyState>
      ) : (
        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl/8 font-semibold tracking-[-0.02em] tabular-nums">{formatMoney(pipeline.total)}</span>
            <span className="text-[13px] text-[var(--o-ink-3)]">
              open across {pipeline.count} {pipeline.count === 1 ? "deal" : "deals"}
            </span>
          </div>
          <div className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Open pipeline by stage">
            {stages
              .filter((s) => s.amount > 0)
              .map((s) => (
                <span key={s.id} className="h-full min-w-1" style={{ flexGrow: s.amount, background: STAGE_FILL[s.color] }} title={`${s.label} · ${formatMoney(s.amount)}`} />
              ))}
          </div>
          <ul className="mt-4 space-y-0.5">
            {stages.map((s) => (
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
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

const CAMPAIGN_STATUS: Record<HomeCampaign["status"], { label: string; tone: StatusTone; pulse?: boolean }> = {
  draft: { label: "Draft", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "info" },
  sending: { label: "Sending", tone: "info", pulse: true },
  sent: { label: "Sent", tone: "good" },
  paused: { label: "Paused", tone: "warn" },
  canceled: { label: "Canceled", tone: "neutral" },
};

export function CampaignsPanel({ campaigns }: { campaigns: HomeCampaign[] }) {
  return (
    <Panel className="flex min-w-0 flex-col">
      <PanelHead title="Recent campaigns">
        <ModuleIcon module="email" size={16} variant="soft" />
      </PanelHead>
      {campaigns.length === 0 ? (
        <EmptyState icon={<PaperPlaneTilt />} title="No campaigns yet" action={linkAction("/app/email/compose", "Write a campaign")}>
          Your latest sends, with open rates, show up here.
        </EmptyState>
      ) : (
        <ul className="flex-1">
          {campaigns.map((c) => {
            const s = CAMPAIGN_STATUS[c.status];
            return (
              <li key={c.id}>
                <Link href={c.status === "draft" ? `/app/email/compose?id=${c.id}` : "/app/email"} className="flex h-[60px] items-center gap-3 px-5 shadow-[inset_0_-1px_0_var(--o-line)] hover:bg-[var(--o-hover)]">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{c.subject}</div>
                    <div className="truncate text-xs text-[var(--o-ink-3)]">
                      {c.list}
                      {c.recipients > 0 && ` · ${formatNumber(c.recipients)}`}
                    </div>
                  </div>
                  <StatusBadge tone={s.tone} pulse={s.pulse} compact>
                    {s.label}
                  </StatusBadge>
                  <span className="w-12 text-right text-[13px] font-medium tabular-nums">{c.openRate === null ? "—" : formatPercent(c.openRate)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="px-5 py-4">
        <PanelLink href="/app/email">All campaigns</PanelLink>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

export function TopPagesPanel({ pages, range }: { pages: HomeData["topPages"]; range: number }) {
  return (
    <Panel className="min-w-0 overflow-hidden">
      <PanelHead title="Top pages">
        <ModuleIcon module="analytics" size={16} variant="soft" />
      </PanelHead>
      {pages.length === 0 ? (
        <EmptyState icon={<ChartBar />} title={`No visits in the last ${range} days`} action={linkAction("/app/analytics", "Set up tracking")}>
          Add the tracking snippet to your website to see which pages people read.
        </EmptyState>
      ) : (
        <ShareTable
          rows={pages.map((r) => ({ key: r.path, label: r.path, count: r.visitors }))}
          head="Path"
          limit={6}
          color={MODULES.analytics.tone}
          footer={
            <div className="flex h-10 items-center px-4">
              <PanelLink href="/app/analytics">More</PanelLink>
            </div>
          }
        />
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ */

function Sentence({ a }: { a: HomeActivity }) {
  if (startsWithVerb(a.text)) {
    return (
      <>
        <span className="font-medium text-[var(--o-ink)]">{a.actor}</span> <RichText text={lowerFirst(a.text)} boldClassName="font-semibold text-[var(--o-ink)]" />
      </>
    );
  }
  return (
    <>
      <RichText text={a.text} boldClassName="font-semibold text-[var(--o-ink)]" />
      {a.actor !== "MRKT" && <span className="text-[var(--o-ink-3)]"> · {a.actor}</span>}
    </>
  );
}

export function ActivityPanel({ activity, tz, now }: { activity: HomeActivity[]; tz: string; now: Date }) {
  const today = dayKey(now, tz);
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000), tz);
  const groups = [
    { label: "Today", items: activity.filter((a) => dayKey(a.at, tz) === today) },
    { label: "Yesterday", items: activity.filter((a) => dayKey(a.at, tz) === yesterday) },
    { label: "Earlier", items: activity.filter((a) => dayKey(a.at, tz) < yesterday) },
  ].filter((g) => g.items.length);
  return (
    <Panel className="mt-4">
      <PanelHead title="Activity" count={activity.length || undefined} />
      {activity.length === 0 ? (
        <EmptyState icon={<Pulse />} title="No activity yet">
          Contacts, emails, posts, visits and rank changes from every module land here as they happen.
        </EmptyState>
      ) : (
        <div className="px-5 pt-1 pb-3">
          {groups.map((g) => (
            <section key={g.label} className="pt-3">
              <h3 className="text-xs font-medium text-[var(--o-ink-3)]">{g.label}</h3>
              <ul className="mt-1">
                {g.items.map((a) => {
                  const row = (
                    <>
                      {a.actor === "MRKT" ? <LogoMark size={24} /> : <Avatar name={a.actor} size={24} />}
                      <p className="min-w-0 pt-0.5 text-[13px] text-[var(--o-ink-2)]">
                        <Sentence a={a} /> <ModuleTag module={a.module} className="ml-1 align-[1px]" />
                      </p>
                      <span className="pt-1 font-mono text-xs text-[var(--o-ink-3)] tabular-nums">{g.label === "Earlier" ? dayLabel(a.at, tz) : clock(a.at, tz)}</span>
                    </>
                  );
                  return (
                    <li key={a.id}>
                      {a.personId ? (
                        <Link href={`/app/crm?person=${a.personId}`} className="-mx-2 grid grid-cols-[24px_1fr_auto] items-start gap-3 rounded-[9px] px-2 py-2 hover:bg-[var(--o-hover)]">
                          {row}
                        </Link>
                      ) : (
                        <div className="grid grid-cols-[24px_1fr_auto] items-start gap-3 py-2">{row}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Panel>
  );
}
