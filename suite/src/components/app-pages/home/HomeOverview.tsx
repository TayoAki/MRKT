"use client";

import { Plus } from "@phosphor-icons/react";
import { useMemo, useState, type ReactNode } from "react";
import { PageHead, Panel, PanelHead } from "@/components/app/Panel";
import { MetricStrip, type StripCell } from "@/components/app/MetricStrip";
import { useCommandMenu } from "@/components/app/CommandMenu";
import { AreaChart, AreaLegend } from "@/components/charts/AreaChart";
import { Button } from "@/components/ui/Button";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { Seg } from "@/components/ui/Seg";
import { formatCompact, formatNumber, MONTHS } from "@/lib/format";
import { getWindow, previousWindow, sumBuckets, percentChange } from "@/lib/mock/analytics";
import { AUDIENCE_DAILY, AUDIENCE_TOTAL } from "@/lib/mock/crm";
import { NOW } from "@/lib/mock/now";
import type { ModuleId } from "@/lib/modules";

type Range = "7" | "30" | "90";

const RANGES: Array<{ value: Range; label: string }> = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
];

/** Cross-module numbers per range. Visitors come from the analytics series; the rest are snapshot mocks. */
const OTHER: Record<Range, { contacts: [number, number]; openRate: [string, number]; pipeline: number; keywords: number }> = {
  "7": { contacts: [302, 11], openRate: ["53.0%", 1.2], pipeline: 3, keywords: 2 },
  "30": { contacts: [1284, 18], openRate: ["52.4%", 3.1], pipeline: 9, keywords: 6 },
  "90": { contacts: [3652, 24], openRate: ["51.8%", 4.6], pipeline: 21, keywords: 14 },
};

const PRESET = { "7": "7day", "30": "30day", "90": "90day" } as const;

function label(module: ModuleId, text: string) {
  return (
    <>
      <ModuleIcon module={module} size={14} variant="soft" />
      {text}
    </>
  );
}

function dayLabels(n: number): string[] {
  return Array.from({ length: n }, (_, k) => {
    const d = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - (n - 1 - k));
    return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  });
}

/**
 * Home top half (SITE_SPEC 7.1): greeting + range control, the cross-module metric strip and
 * the audience growth chart. `aside` is the server-rendered "Today" panel.
 */
export function HomeOverview({ aside }: { aside: ReactNode }) {
  const [range, setRange] = useState<Range>("30");
  const { open } = useCommandMenu();

  const data = useMemo(() => {
    const n = Number(range);
    const w = getWindow(PRESET[range]);
    const cur = sumBuckets(w.buckets).visitors;
    const prev = sumBuckets(previousWindow(w)!.buckets).visitors;
    const o = OTHER[range];
    const cells: StripCell[] = [
      { key: "visitors", label: label("analytics", "Visitors"), value: formatCompact(cur), delta: percentChange(cur, prev) ?? 0, href: "/app/analytics" },
      { key: "contacts", label: label("crm", "New contacts"), value: formatNumber(o.contacts[0]), delta: o.contacts[1], href: "/app/crm" },
      { key: "open", label: label("email", "Email open rate"), value: o.openRate[0], delta: o.openRate[1], href: "/app/email" },
      { key: "pipeline", label: label("crm", "Pipeline"), value: "$412K", delta: o.pipeline, href: "/app/crm/pipeline" },
      { key: "keywords", label: label("seo", "Top-10 keywords"), value: "38", delta: o.keywords, deltaSuffix: "", href: "/app/seo" },
    ];
    const series = AUDIENCE_DAILY.slice(-n);
    const previous = AUDIENCE_DAILY.slice(-2 * n, -n);
    const added = series.reduce((s, v) => s + v, 0);
    return { n, cells, series, previous, added, labels: dayLabels(n) };
  }, [range]);

  return (
    <>
      <PageHead
        title="Good morning, Ana"
        description={`Here's what happened across Northwind Studio in the last ${data.n} days.`}
        actions={
          <>
            <Seg options={RANGES} value={range} onChange={setRange} ariaLabel="Date range" />
            <Button variant="ink" size="app" onClick={() => open("create")}>
              <Plus weight="bold" />
              New
            </Button>
          </>
        }
      />

      <MetricStrip cells={data.cells} />

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel className="min-w-0">
          <PanelHead title="Audience growth">
            <div className="hidden sm:block">
              <AreaLegend className="[&>span:first-child>span]:bg-analytics" />
            </div>
          </PanelHead>
          <div className="p-5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-[32px] font-semibold tracking-tight text-[var(--o-ink)] tabular-nums">{formatNumber(AUDIENCE_TOTAL)}</span>
              <span className="text-[13px] text-[#23794a] tabular-nums">
                +{formatNumber(data.added)} in {data.n} days
              </span>
            </div>
            <AreaChart
              key={range}
              className="mt-4 text-analytics"
              data={data.series}
              previous={data.previous}
              labels={data.labels}
              seriesLabel="New this period"
              previousLabel="Previous period"
            />
          </div>
        </Panel>
        {aside}
      </div>
    </>
  );
}
