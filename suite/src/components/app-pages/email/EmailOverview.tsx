"use client";

import { Plus, UploadSimple } from "@phosphor-icons/react";
import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { PageHead, Panel } from "@/components/app/Panel";
import { AreaChart } from "@/components/charts/AreaChart";
import { Button } from "@/components/ui/Button";
import { Seg } from "@/components/ui/Seg";
import { SendsChart } from "./SendsChart";
import type { EmailOverviewData } from "./types";

type EmailPeriod = "7d" | "30d";

const PERIODS = [
  { value: "7d" as const, label: "7 days" },
  { value: "30d" as const, label: "30 days" },
];

/** Inset hairline drawn above the content, so opaque cells don't cover the panel's own inset ring. */
const RING_ON_TOP =
  "relative after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[var(--sh-o-panel)]";

/**
 * Email overview (SITE_SPEC 7.4): MailCheap's hairline KPI strip over the subscribers chart, then the
 * emails-per-day bars with the previous period ghosted behind. The period switch drives both.
 */
export function EmailOverview({ data: overview }: { data: EmailOverviewData }) {
  const [period, setPeriod] = useState<EmailPeriod>("30d");
  const data = overview.periods[period];
  const { subscribers, sent } = data;
  const floor = subscribers.floor;
  const gained = subscribers.gained;

  return (
    <>
      <PageHead
        module="email"
        title="Campaigns"
        description={`${overview.newsletterName} · ${formatNumber(overview.subscribers)} active subscriber${overview.subscribers === 1 ? "" : "s"}`}
        actions={
          <>
            <Seg options={PERIODS} value={period} onChange={setPeriod} ariaLabel="Period" />
            <Button variant="raised" size="app" href="/app/crm">
              <UploadSimple />
              Import contacts
            </Button>
            <Button variant="ink" size="app" href="/app/email/compose">
              <Plus weight="bold" />
              New campaign
            </Button>
          </>
        }
      />

      <Panel className={cn("animate-enter overflow-hidden", RING_ON_TOP)}>
        <dl className="grid grid-cols-3 gap-px bg-[var(--o-line)] lg:grid-cols-6">
          {data.kpis.map((k) => (
            <div key={k.label} className="flex min-w-0 flex-col gap-1 bg-white px-4 py-3.5 sm:px-5">
              <dt className="truncate text-xs text-[var(--o-ink-3)]">{k.label}</dt>
              <dd className="text-lg font-semibold tracking-tight text-[var(--o-ink)] tabular-nums">{k.value}</dd>
              <dd className={cn("text-xs tabular-nums", k.good === null ? "text-[var(--o-ink-3)]" : k.good ? "text-[#009767]" : "text-[#e40014]")}>{k.change}</dd>
            </div>
          ))}
        </dl>

        <div className="border-t border-[var(--o-line)] p-6">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <p className="text-xs text-[var(--o-ink-3)]">Subscribers</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
                <span className="text-4xl font-semibold tracking-tight tabular-nums">{formatNumber(subscribers.total)}</span>
                <span className={cn("text-[13px] tabular-nums", gained > 0 ? "text-[#009767]" : gained < 0 ? "text-[#e40014]" : "text-[var(--o-ink-3)]")}>
                  {gained >= 0 ? "+" : "−"}
                  {formatNumber(Math.abs(gained))} in {data.span}
                </span>
              </p>
            </div>
            <Legend />
          </div>
          <AreaChart
            key={period}
            className="mt-6 text-[#30a46c]"
            heightClass="h-56"
            data={subscribers.current.map((v) => v - floor)}
            previous={subscribers.previous.map((v) => v - floor)}
            labels={subscribers.days.map((d) => d.label)}
            format={(v) => formatNumber(v + floor)}
            seriesLabel="Subscribers"
            previousLabel={`Previous ${data.span}`}
          />
        </div>
      </Panel>

      <div className="mt-4 animate-enter" style={{ "--stagger": 1 } as CSSProperties}>
      <Panel className="p-6">
        <p className="text-xs text-[var(--o-ink-3)]">Emails sent per day</p>
        <p className="mt-1 mb-6 flex flex-wrap items-baseline gap-x-3">
          <span className="text-3xl font-semibold tracking-tight tabular-nums">{formatNumber(sent.total)}</span>
          <span className="text-[13px] text-[var(--o-ink-3)] tabular-nums">
            {formatNumber(sent.previousTotal)} in the previous {data.span}
          </span>
        </p>
        <SendsChart key={period} current={sent.current} previous={sent.previous} days={sent.days} previousDays={sent.previousDays} />
      </Panel>
      </div>
    </>
  );
}

function Legend() {
  return (
    <div className="flex items-center gap-4 text-xs text-[var(--o-ink-3)]">
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-3 rounded bg-[#30a46c]" />
        This period
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-3 bg-[repeating-linear-gradient(90deg,#9aa2ac_0_3px,transparent_3px_6px)]" />
        Previous period
      </span>
    </div>
  );
}
