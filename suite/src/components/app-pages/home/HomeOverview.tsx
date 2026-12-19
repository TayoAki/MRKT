"use client";

import { Plus } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition, type ReactNode } from "react";
import { useCommandMenu } from "@/components/app/CommandMenu";
import { MetricStrip, type StripCell } from "@/components/app/MetricStrip";
import { PageHead, Panel, PanelHead } from "@/components/app/Panel";
import { AreaChart, AreaLegend } from "@/components/charts/AreaChart";
import { Button } from "@/components/ui/Button";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { formatCompact, formatMoney, formatNumber, formatPercent } from "@/lib/format";
import type { ModuleId } from "@/lib/modules";
import { HOME_RANGES, type HomeData, type HomeMetric, type HomeRange } from "./types";

function label(module: ModuleId, text: string) {
  return (
    <>
      <ModuleIcon module={module} size={14} variant="soft" />
      {text}
    </>
  );
}

const CELLS: Record<HomeMetric["key"], { module: ModuleId; label: string; href: string; format: (v: number) => string }> = {
  visitors: { module: "analytics", label: "Visitors", href: "/app/analytics", format: formatCompact },
  contacts: { module: "crm", label: "New contacts", href: "/app/crm", format: formatNumber },
  open: { module: "email", label: "Email open rate", href: "/app/email", format: (v) => formatPercent(v) },
  pipeline: { module: "crm", label: "Pipeline", href: "/app/crm/pipeline", format: (v) => formatMoney(v, { compact: true }) },
  keywords: { module: "seo", label: "Top-10 keywords", href: "/app/seo", format: formatNumber },
};

/**
 * Home top half (SITE_SPEC 7.1): greeting + range control, the cross-module metric strip and
 * the audience growth chart. The range lives in the URL (`?range=7`) and is server-rendered.
 */
export function HomeOverview({ data, aside }: { data: HomeData; aside: ReactNode }) {
  const router = useRouter();
  const { open } = useCommandMenu();
  const [loading, start] = useTransition();
  const [range, setRange] = useOptimistic<HomeRange, HomeRange>(data.range, (_, next) => next);

  const pick = (r: HomeRange) =>
    start(() => {
      setRange(r);
      router.replace(r === 30 ? "/app" : `/app?range=${r}`, { scroll: false });
    });

  const cells: StripCell[] = data.metrics.map((m) => {
    const c = CELLS[m.key];
    return {
      key: m.key,
      label: label(c.module, c.label),
      value: m.value === null ? "—" : c.format(m.value),
      delta: m.delta,
      deltaSuffix: m.deltaSuffix,
      href: c.href,
    };
  });

  return (
    <>
      <PageHead
        title={`${data.greeting}, ${data.firstName}`}
        description={`Here's what happened across ${data.workspaceName} in the last ${range} days.`}
        actions={
          <>
            <Seg<string>
              options={HOME_RANGES.map((r) => ({ value: String(r), label: `${r} days` }))}
              value={String(range)}
              onChange={(v) => pick(Number(v) as HomeRange)}
              ariaLabel="Date range"
            />
            <Button variant="ink" size="app" onClick={() => open("create")}>
              <Plus weight="bold" />
              New
            </Button>
          </>
        }
      />

      <div className={cn("transition-opacity duration-150", loading && "opacity-60")}>
        <MetricStrip cells={cells} />

        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
          <Panel className="min-w-0">
            <PanelHead title="Audience growth">
              <div className="hidden sm:block">
                <AreaLegend className="[&>span:first-child>span]:bg-analytics" current="New subscribers" />
              </div>
            </PanelHead>
            <div className="p-5">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[32px] font-semibold tracking-tight text-[var(--o-ink)] tabular-nums">{formatNumber(data.audience.total)}</span>
                <span className="text-[13px] text-[var(--o-ink-3)]">subscribers</span>
                <span className={cn("text-[13px] tabular-nums", data.audience.added ? "text-[#23794a]" : "text-[var(--o-ink-3)]")}>
                  +{formatNumber(data.audience.added)} in {data.range} days
                </span>
              </div>
              <AreaChart
                key={data.range}
                className="mt-4 text-analytics"
                data={data.audience.series}
                previous={data.audience.previous}
                labels={data.audience.labels}
                seriesLabel="New subscribers"
                previousLabel="Previous period"
              />
            </div>
          </Panel>
          {aside}
        </div>
      </div>
    </>
  );
}
