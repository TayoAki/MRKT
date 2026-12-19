"use client";

import {
  AndroidLogo,
  AppleLogo,
  ArrowSquareIn,
  Browser,
  ChartBar,
  Code,
  Compass,
  CurrencyDollar,
  Desktop,
  DeviceMobile,
  DeviceTablet,
  EnvelopeSimple,
  GoogleChromeLogo,
  LinkSimple,
  LinuxLogo,
  MagnifyingGlass,
  Megaphone,
  ShareNetwork,
  WindowsLogo,
  type Icon,
} from "@phosphor-icons/react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { EmptyState, PageHead, Panel, PanelHead } from "@/components/app/Panel";
import { MetricStrip, type StripCell } from "@/components/app/MetricStrip";
import { useToast } from "@/components/app/Toast";
import { AreaChart, AreaLegend } from "@/components/charts/AreaChart";
import { OverlapBars } from "@/components/charts/OverlapBars";
import { ShareTable, type ShareRow } from "@/components/charts/ShareTable";
import { Button } from "@/components/ui/Button";
import { Favicon } from "@/components/ui/parts";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { formatCompact, formatDuration, formatNumber } from "@/lib/format";
import { MODULES } from "@/lib/modules";
import { useDashboard } from "./analytics-state";
import { DATE_PRESETS, DIMENSIONS, PANELS, WEEKDAY_LABELS, stateSig, type DimensionId } from "./config";
import { Goals } from "./Goals";
import { drillDown, getPeriod } from "./periods";
import type { Totals } from "./types";

const TONE = MODULES.analytics.tone;

/** Display metrics derived from totals. */
function deriveMetrics(t: Totals) {
  return {
    visitors: t.visitors,
    visits: t.visits,
    views: t.views,
    bounceRate: t.visits ? t.bounces / t.visits : 0,
    duration: t.visits ? t.totaltime / t.visits : 0,
  };
}
type MetricKey = keyof ReturnType<typeof deriveMetrics>;

/** Relative change in percent, rounded; null when there is nothing to compare against. */
function percentChange(cur: number, prev: number): number | null {
  if (!prev) return null;
  return Math.round(((cur - prev) / prev) * 100);
}

const METRICS: Array<{ key: MetricKey; label: string; format: (v: number) => string; invert?: boolean }> = [
  { key: "visitors", label: "Visitors", format: formatCompact },
  { key: "visits", label: "Visits", format: formatCompact },
  { key: "views", label: "Views", format: formatCompact },
  { key: "bounceRate", label: "Bounce rate", format: (v) => `${Math.round(v * 100)}%`, invert: true },
  { key: "duration", label: "Visit duration", format: formatDuration },
];

/** Per-bucket value of a metric, as plotted (bounce in %, duration in seconds). */
function bucketValue(b: Totals, key: MetricKey): number {
  const m = deriveMetrics(b);
  if (key === "bounceRate") return Math.round(m.bounceRate * 100);
  if (key === "duration") return Math.round(m.duration);
  return m[key];
}

/** Umami overview (SITE_SPEC 7.9): metric strip, traffic chart, breakdown tables, heatmap, goals. */
export function Dashboard() {
  const { state, data, pending, update, addFilter, setInstallOpen } = useDashboard();
  const { toast } = useToast();
  const [metric, setMetric] = useState<MetricKey>("visitors");
  const [mode, setMode] = useState<"bar" | "line">("bar");
  const [picked, setPicked] = useState<{ sig: string; index: number } | null>(null);

  const cur = deriveMetrics(data.totals);
  const prev = data.prevTotals ? deriveMetrics(data.prevTotals) : null;
  const compare = state.compare === "prev" && !!prev;
  const cells: StripCell[] = METRICS.map((m) => {
    const delta = compare ? percentChange(cur[m.key], prev![m.key]) : null;
    return { key: m.key, label: m.label, value: m.format(cur[m.key]), delta: delta ?? undefined, invert: m.invert };
  });

  const presetLabel = DATE_PRESETS.find((p) => p.value === state.date)!.label;
  // The window label follows the (optimistic) URL state right away; numbers follow when the server answers.
  const rangeLabel = stateSig(state) === data.sig ? data.rangeLabel : getPeriod(state.date, state.offset, data.now, data.tz, data.firstAt).rangeLabel;
  const highlight = picked?.sig === `${data.sig}|${metric}` ? picked.index : null;
  const sel = METRICS.find((m) => m.key === metric)!;

  // Bar mode: Visitors/Visits sit in front of Views (Umami); other metrics in front of the previous period.
  const backIsViews = metric === "visitors" || metric === "visits";
  const bars = data.series.map((b, i) => ({
    label: b.label,
    front: bucketValue(b, metric),
    back: backIsViews ? b.views : data.previous?.[i] ? bucketValue(data.previous[i], metric) : 0,
  }));

  return (
    <>
      <PageHead title="Analytics" description="Cookie-free and GDPR-friendly. Identified visitors link to their CRM record." />

      {data.firstAt === null && (
        <Panel className="mb-4">
          <EmptyState
            icon={<ChartBar />}
            title="No page views yet"
            action={
              <Button variant="ink" size="app" onClick={() => setInstallOpen(true)}>
                <Code />
                Install tracking
              </Button>
            }
          >
            Add the tracking snippet to your site and visitors show up here within seconds. No cookies, no banner.
          </EmptyState>
        </Panel>
      )}

      <div aria-busy={pending} data-compute-ms={data.computeMs} className={cn("transition-opacity duration-200", pending ? "opacity-60 delay-150" : "opacity-100")}>
        <MetricStrip cells={cells} selected={metric} onSelect={(k) => setMetric(k as MetricKey)} />

        <Panel className="mt-4 min-h-[460px] p-6 max-sm:px-3">
          <div className="mb-4 flex items-center gap-3">
            <p className="min-w-0 truncate text-[13px] text-[var(--o-ink-3)]">
              <span className="font-medium text-[var(--o-ink)]">{sel.label}</span> · {state.offset === 0 ? presetLabel : rangeLabel}
              {state.filters.length > 0 && ` · ${state.filters.length} filter${state.filters.length > 1 ? "s" : ""}`}
            </p>
            <Seg<"bar" | "line">
              options={[
                { value: "bar", label: "Bar" },
                { value: "line", label: "Line" },
              ]}
              value={mode}
              onChange={setMode}
              ariaLabel="Chart type"
              className="ml-auto shrink-0"
            />
          </div>
          {mode === "bar" ? (
            <OverlapBars
              key={`${data.sig}|${metric}`}
              data={bars}
              color={TONE}
              frontLabel={sel.label}
              backLabel={backIsViews ? "Views" : "Previous period"}
              highlight={highlight}
              onBarClick={(i) => {
                const b = data.series[i];
                if (b.future) return;
                setPicked({ sig: `${data.sig}|${metric}`, index: i });
                const target = drillDown(data.unit, { start: b.start, end: b.start, label: b.label, title: b.title, future: b.future }, data.now, data.tz);
                toast(`Showing ${data.unit === "day" ? b.label : b.title}`);
                if (target) update({ date: target.date, offset: target.offset });
              }}
            />
          ) : (
            <div className="text-analytics">
              <AreaChart
                key={`${data.sig}|${metric}|line`}
                data={data.series.map((b) => bucketValue(b, metric))}
                previous={compare && data.previous ? data.previous.map((b) => bucketValue(b, metric)) : undefined}
                labels={data.series.map((b) => b.label)}
                heightClass="h-[320px]"
                format={(v) => (metric === "bounceRate" ? `${v}%` : metric === "duration" ? formatDuration(v) : formatNumber(v))}
                seriesLabel={sel.label}
              />
              <div className="mt-4 flex justify-center text-[13px] text-[var(--o-ink-2)]">
                {compare ? (
                  <AreaLegend current={sel.label} className="[&>span:first-child>span]:bg-analytics" />
                ) : (
                  <span className="flex items-center gap-1.5">
                    <span className="h-0.5 w-3 rounded bg-analytics" />
                    {sel.label}
                  </span>
                )}
              </div>
            </div>
          )}
        </Panel>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {PANELS.map((p) => (
            <BreakdownPanel key={p.id} panel={p} onFilter={(table, value) => addFilter({ table, value })} />
          ))}
        </div>

        <TrafficHeatmap />
        <Goals />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Breakdown tables                                                    */
/* ------------------------------------------------------------------ */

const ROW_ICONS: Record<string, Icon> = {
  direct: ArrowSquareIn,
  newsletter: EnvelopeSimple,
  search: MagnifyingGlass,
  social: ShareNetwork,
  email: EnvelopeSimple,
  referral: LinkSimple,
  paid: CurrencyDollar,
  campaign: Megaphone,
  chrome: GoogleChromeLogo,
  safari: Compass,
  browser: Browser,
  apple: AppleLogo,
  windows: WindowsLogo,
  android: AndroidLogo,
  linux: LinuxLogo,
  desktop: Desktop,
  mobile: DeviceMobile,
  tablet: DeviceTablet,
};

function rowLabel(label: string, icon?: string, meta?: string): ReactNode {
  let glyph: ReactNode = null;
  if (icon === "favicon" && meta) glyph = <Favicon domain={meta} size={16} />;
  else if (icon === "flag") glyph = <span className="w-4 shrink-0 text-center text-[14px] leading-none">{meta}</span>;
  else if (icon && ROW_ICONS[icon]) {
    const I = ROW_ICONS[icon];
    glyph = <I size={16} weight={icon === "apple" || icon === "windows" || icon === "android" || icon === "linux" ? "fill" : "regular"} className="shrink-0 text-[var(--o-ink-3)]" />;
  }
  return (
    <>
      {glyph}
      <span className="truncate">{label}</span>
      {icon === "newsletter" && meta && <span className="truncate text-[var(--o-ink-3)]">· {meta}</span>}
    </>
  );
}

function BreakdownPanel({ panel, onFilter }: { panel: (typeof PANELS)[number]; onFilter: (table: DimensionId, value: string) => void }) {
  const { data } = useDashboard();
  const [tab, setTab] = useState<DimensionId>(panel.tabs[0].value);
  const [expanded, setExpanded] = useState(false);
  const rows: ShareRow[] = (data.tables[tab] ?? []).map((r) => ({
    key: r.value,
    label: rowLabel(r.label, r.icon, r.meta),
    count: r.count,
  }));
  const more = rows.length > 8;

  return (
    <Panel className="flex min-w-0 flex-col overflow-hidden">
      <div className="flex h-14 items-center gap-3 px-5">
        <h2 className="text-base font-semibold tracking-[-0.025em] text-[var(--o-ink)]">{panel.title}</h2>
        <Seg
          options={panel.tabs}
          value={tab}
          onChange={(v) => {
            setTab(v);
            setExpanded(false);
          }}
          ariaLabel={`${panel.title} breakdown`}
          className="ml-auto"
        />
      </div>
      <ShareTable
        rows={rows}
        head={DIMENSIONS[tab].head}
        color={TONE}
        limit={expanded ? rows.length : 8}
        onRowClick={(r) => onFilter(tab, r.key)}
        className="flex-1 shadow-[inset_0_1px_0_var(--o-line)]"
        footer={
          <div className="flex h-10 items-center px-4">
            {rows.length === 0 ? (
              <span className="text-[var(--o-ink-3)]">No {DIMENSIONS[tab].head.toLowerCase()} data for this period</span>
            ) : more ? (
              <button type="button" onClick={() => setExpanded((v) => !v)} className="group inline-flex items-center gap-1 text-[var(--o-ink-2)] hover:text-[var(--o-ink)]">
                {expanded ? "Less" : "More"}
                <span aria-hidden className={cn("transition-transform duration-150", expanded ? "-rotate-90" : "group-hover:translate-x-0.5")}>
                  →
                </span>
              </button>
            ) : (
              <span className="text-[var(--o-ink-3)]">
                {rows.length} {rows.length === 1 ? "row" : "rows"}
              </span>
            )}
          </div>
        }
      />
    </Panel>
  );
}

/* ------------------------------------------------------------------ */
/* Weekly heatmap                                                      */
/* ------------------------------------------------------------------ */

const HOUR_TICKS: Array<{ h: number; label: string }> = [
  { h: 0, label: "12am" },
  { h: 6, label: "6am" },
  { h: 12, label: "12pm" },
  { h: 18, label: "6pm" },
  { h: 23, label: "11pm" },
];

function hourName(h: number): string {
  return `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
}

function TrafficHeatmap() {
  const { data } = useDashboard();
  const [kind, setKind] = useState<"visitors" | "views">("visitors");
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  const grid = data.heatmap[kind];

  const max = Math.max(1, ...grid.flat());

  return (
    <Panel className="mt-4">
      <PanelHead title="Traffic by hour">
        <Seg
          options={[
            { value: "visitors", label: "Visitors" },
            { value: "views", label: "Views" },
          ]}
          value={kind}
          onChange={setKind}
          ariaLabel="Heatmap metric"
        />
      </PanelHead>
      <div className="overflow-x-auto p-5">
        <div className="relative min-w-[560px]" onMouseLeave={() => setHover(null)}>
          {grid.map((row, d) => {
            const total = row.reduce((s, v) => s + v, 0);
            return (
              <div key={d} className="grid grid-cols-[40px_minmax(0,1fr)_64px] items-center gap-3 py-[3px]">
                <span className="text-[13px] text-[var(--o-ink-3)]">{WEEKDAY_LABELS[d]}</span>
                <div className="grid grid-cols-[repeat(24,minmax(0,1fr))] gap-1">
                  {row.map((v, h) => {
                    const pct = v ? Math.max(6, Math.round((v / max) * 100)) : 0;
                    const on = hover?.d === d && hover.h === h;
                    return (
                      <span
                        key={h}
                        onMouseEnter={() => setHover({ d, h })}
                        className={cn("h-4 rounded-[4px] transition-shadow", on && "shadow-[0_0_0_1.5px_var(--o-ink)]")}
                        style={{ background: `color-mix(in oklab, ${TONE} ${pct}%, var(--o-track))` } as CSSProperties}
                        aria-label={`${WEEKDAY_LABELS[d]} ${hourName(h)}: ${formatNumber(v)} ${kind}`}
                      />
                    );
                  })}
                </div>
                <span className="text-right text-[13px] font-bold text-[var(--o-ink)] tabular-nums">{formatCompact(total)}</span>
              </div>
            );
          })}
          <div className="mt-2 grid grid-cols-[40px_minmax(0,1fr)_64px] gap-3">
            <span />
            <div className="grid grid-cols-[repeat(24,minmax(0,1fr))] gap-1 text-[12px] text-[var(--o-ink-3)]">
              {HOUR_TICKS.map((t) => (
                <span key={t.h} className="whitespace-nowrap" style={{ gridColumnStart: t.h + 1 }}>
                  {t.label}
                </span>
              ))}
            </div>
          </div>
          {hover && (
            <div
              className="pointer-events-none absolute z-10 grid min-w-32 gap-1 rounded-lg border border-[var(--o-line)] bg-white px-2.5 py-1.5 text-xs shadow-xl"
              style={{ top: hover.d * 22 - 50, left: `calc(52px + (100% - 128px) * ${(hover.h + 0.5) / 24})`, transform: "translateX(-50%)" }}
            >
              <span className="font-semibold text-[var(--o-ink)]">
                {WEEKDAY_LABELS[hover.d]}, {hourName(hover.h)}
              </span>
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-[2px]" style={{ background: TONE }} />
                <span className="text-[var(--o-ink-3)]">{kind === "visitors" ? "Visitors" : "Views"}</span>
                <span className="ml-auto pl-3 font-mono font-medium text-[var(--o-ink)] tabular-nums">{formatNumber(grid[hover.d][hover.h])}</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
