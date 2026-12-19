"use client";

import {
  AndroidLogo,
  AppleLogo,
  ArrowSquareIn,
  Browser,
  Compass,
  CurrencyDollar,
  Desktop,
  DeviceMobile,
  DeviceTablet,
  EnvelopeSimple,
  Eye,
  GoogleChromeLogo,
  Lightning,
  LinkSimple,
  LinuxLogo,
  MagnifyingGlass,
  Megaphone,
  ShareNetwork,
  WindowsLogo,
  type Icon,
} from "@phosphor-icons/react";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { PageHead, Panel, PanelHead } from "@/components/app/Panel";
import { MetricStrip, type StripCell } from "@/components/app/MetricStrip";
import { useToast } from "@/components/app/Toast";
import { AreaChart, AreaLegend } from "@/components/charts/AreaChart";
import { OverlapBars } from "@/components/charts/OverlapBars";
import { ShareTable, type ShareRow } from "@/components/charts/ShareTable";
import { Favicon } from "@/components/ui/parts";
import { Seg } from "@/components/ui/Seg";
import { cn } from "@/lib/cn";
import { formatCompact, formatDuration, formatNumber, formatPercent } from "@/lib/format";
import {
  DATE_PRESETS,
  PANELS,
  TABLES,
  WEEKDAY_LABELS,
  applyFilters,
  deriveMetrics,
  getWindow,
  goalConversions,
  heatmap,
  percentChange,
  previousWindow,
  sumBuckets,
  tableRows,
  type Bucket,
  type MetricKey,
} from "@/lib/mock/analytics";
import { MODULES } from "@/lib/modules";
import { useDashboard } from "./analytics-state";

const TONE = MODULES.analytics.tone;

const METRICS: Array<{ key: MetricKey; label: string; format: (v: number) => string; invert?: boolean }> = [
  { key: "visitors", label: "Visitors", format: formatCompact },
  { key: "visits", label: "Visits", format: formatCompact },
  { key: "views", label: "Views", format: formatCompact },
  { key: "bounceRate", label: "Bounce rate", format: (v) => `${Math.round(v * 100)}%`, invert: true },
  { key: "duration", label: "Visit duration", format: formatDuration },
];

/** Per-bucket value of a metric, as plotted (bounce in %, duration in seconds). */
function bucketValue(b: Bucket, key: MetricKey): number {
  const m = deriveMetrics(b);
  if (key === "bounceRate") return Math.round(m.bounceRate * 100);
  if (key === "duration") return Math.round(m.duration);
  return m[key];
}

/** Umami overview (SITE_SPEC 7.9): metric strip, traffic chart, breakdown tables, heatmap, goals. */
export function Dashboard() {
  const { state, addFilter } = useDashboard();
  const { toast } = useToast();
  const [metric, setMetric] = useState<MetricKey>("visitors");
  const [mode, setMode] = useState<"bar" | "line">("bar");
  const [picked, setPicked] = useState<{ sig: string; index: number } | null>(null);

  const data = useMemo(() => {
    const w = getWindow(state.date, state.offset);
    const buckets = applyFilters(w.buckets, state.filters);
    const pw = previousWindow(w);
    const prevBuckets = pw ? applyFilters(pw.buckets, state.filters) : null;
    const cur = deriveMetrics(sumBuckets(buckets));
    const prev = prevBuckets ? deriveMetrics(sumBuckets(prevBuckets)) : null;
    const windowKey = `${state.date}:${state.offset}`;
    const sig = `${windowKey}|${state.filters.map((f) => `${f.table}=${f.value}`).join("&")}`;
    return { w, buckets, prevBuckets, cur, prev, windowKey, sig };
  }, [state]);

  const compare = state.compare === "prev" && !!data.prev;
  const cells: StripCell[] = METRICS.map((m) => {
    const delta = compare ? percentChange(data.cur[m.key], data.prev![m.key]) : null;
    return { key: m.key, label: m.label, value: m.format(data.cur[m.key]), delta: delta ?? undefined, invert: m.invert };
  });

  const presetLabel = DATE_PRESETS.find((p) => p.value === state.date)!.label;
  const highlight = picked?.sig === `${data.sig}|${metric}` ? picked.index : null;
  const sel = METRICS.find((m) => m.key === metric)!;

  // Bar mode: Visitors/Visits sit in front of Views (Umami); other metrics in front of the previous period.
  const backIsViews = metric === "visitors" || metric === "visits";
  const bars = data.buckets.map((b, i) => ({
    label: b.label,
    front: bucketValue(b, metric),
    back: backIsViews ? b.views : data.prevBuckets?.[i] ? bucketValue(data.prevBuckets[i], metric) : 0,
  }));

  return (
    <>
      <PageHead title="Analytics" description="Cookie-free and GDPR-friendly. Identified visitors link to their CRM record." />

      <MetricStrip cells={cells} selected={metric} onSelect={(k) => setMetric(k as MetricKey)} />

      <Panel className="mt-4 min-h-[460px] p-6 max-sm:px-3">
        <div className="mb-4 flex items-center gap-3">
          <p className="min-w-0 truncate text-[13px] text-[var(--o-ink-3)]">
            <span className="font-medium text-[var(--o-ink)]">{sel.label}</span> · {state.offset === 0 ? presetLabel : data.w.rangeLabel}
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
              const b = data.buckets[i];
              setPicked({ sig: `${data.sig}|${metric}`, index: i });
              toast(`Showing ${data.w.unit === "day" ? b.label : b.title}`);
            }}
          />
        ) : (
          <div className="text-analytics">
            <AreaChart
              key={`${data.sig}|${metric}|line`}
              data={data.buckets.map((b) => bucketValue(b, metric))}
              previous={compare && data.prevBuckets ? data.prevBuckets.map((b) => bucketValue(b, metric)) : undefined}
              labels={data.buckets.map((b) => b.label)}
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
          <BreakdownPanel key={p.id} panel={p} visitors={data.cur.visitors} windowKey={data.windowKey} onFilter={(table, value) => addFilter({ table, value })} />
        ))}
      </div>

      <TrafficHeatmap />
      <Goals visitors={data.cur.visitors} windowKey={data.windowKey} canonical={state.date === "30day" && state.offset === 0 && state.filters.length === 0} />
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

function BreakdownPanel({
  panel,
  visitors,
  windowKey,
  onFilter,
}: {
  panel: (typeof PANELS)[number];
  visitors: number;
  windowKey: string;
  onFilter: (table: string, value: string) => void;
}) {
  const { state } = useDashboard();
  const [tab, setTab] = useState(panel.tabs[0].value);
  const [expanded, setExpanded] = useState(false);
  const table = TABLES[tab];
  const rows: ShareRow[] = tableRows(tab, visitors, windowKey, state.filters).map((r) => ({
    key: r.label,
    label: rowLabel(r.label, r.row.icon, r.row.meta),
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
        head={table.head}
        color={TONE}
        limit={expanded ? rows.length : 8}
        onRowClick={(r) => onFilter(tab, r.key)}
        className="flex-1 shadow-[inset_0_1px_0_var(--o-line)]"
        footer={
          <div className="flex h-10 items-center px-4">
            {more ? (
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
  const { state } = useDashboard();
  const [kind, setKind] = useState<"visitors" | "views">("visitors");
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);

  const grid = useMemo(() => {
    const w = getWindow(state.date, state.offset);
    const buckets = applyFilters(w.buckets, state.filters);
    const g = heatmap(w, buckets);
    if (kind === "visitors") return g;
    const t = sumBuckets(buckets);
    const r = t.visitors ? t.views / t.visitors : 0;
    return g.map((row) => row.map((v) => Math.round(v * r)));
  }, [state, kind]);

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

/* ------------------------------------------------------------------ */
/* Goals                                                               */
/* ------------------------------------------------------------------ */

function Goals({ visitors, windowKey, canonical }: { visitors: number; windowKey: string; canonical: boolean }) {
  const goals = goalConversions(visitors, windowKey, canonical);
  return (
    <Panel className="mt-4">
      <PanelHead title="Goals" count={goals.length} />
      <ul>
        {goals.map((g) => {
          const rate = g.total ? g.converted / g.total : 0;
          const I = g.kind === "event" ? Lightning : Eye;
          return (
            <li
              key={g.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 px-5 py-3.5 shadow-[inset_0_-1px_0_var(--o-line)] last:shadow-none sm:grid-cols-[minmax(0,1fr)_minmax(160px,320px)_72px]"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-[var(--o-ink)]">{g.name}</div>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--o-ink-3)]">
                  <I size={13} />
                  {g.kind === "event" ? "Event" : "Page view"} <span className="font-mono">{g.target}</span>
                </div>
              </div>
              <div className="order-last col-span-2 sm:order-none sm:col-span-1">
                <div className="mb-1.5 text-[13px] text-[var(--o-ink-2)] tabular-nums">
                  {formatNumber(g.converted)} / {formatNumber(g.total)}
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--o-track)]">
                  <div className="h-full origin-left animate-fill rounded-full" style={{ width: `${Math.max(0.5, rate * 100)}%`, background: TONE }} />
                </div>
              </div>
              <span className="text-right text-[15px] font-bold text-[var(--o-ink)] tabular-nums">{formatPercent(rate)}</span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
