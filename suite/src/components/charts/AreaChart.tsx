"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { areaPath, linePath, niceMax } from "./scale";

/**
 * MailCheap period-over-period area chart (SITE_SPEC 5.4). Color comes from `currentColor`,
 * so set it with a text class on `className` (e.g. "text-analytics").
 */
export function AreaChart({
  data,
  previous,
  labels,
  className,
  heightClass = "h-52 sm:h-64",
  format = (v: number) => v.toLocaleString("en-US"),
  seriesLabel = "This period",
  previousLabel = "Previous period",
  ticks = 4,
}: {
  data: number[];
  previous?: number[];
  /** One label per point; about five are shown on the axis. */
  labels?: string[];
  className?: string;
  heightClass?: string;
  format?: (v: number) => string;
  seriesLabel?: string;
  previousLabel?: string;
  ticks?: number;
}) {
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...data, ...(previous ?? [0])), ticks);
  const n = data.length;
  const last = data[n - 1];
  const xPct = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 0);
  const yPct = (v: number) => 100 - (v / max) * 100;
  const axisEvery = labels ? Math.max(1, Math.round((labels.length - 1) / 4)) : 1;

  return (
    <div className={cn("relative", className)}>
      <div className={cn("relative ml-10", heightClass)}>
        {/* gridlines + y labels */}
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = (max / ticks) * (ticks - i);
          return (
            <div key={i} className="absolute inset-x-0" style={{ top: `${(i / ticks) * 100}%` }}>
              <div className="border-t border-dashed border-[var(--o-line-2)]" />
              <span className="absolute -left-10 w-8 -translate-y-1/2 text-right text-[11px] text-[var(--o-ink-3)] tabular-nums">
                {format(Math.round(v))}
              </span>
            </div>
          );
        })}

        <svg viewBox="0 0 600 200" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={`fill-${id}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="currentColor" stopOpacity="0.1" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          {previous && (
            <path
              d={linePath(previous, max)}
              fill="none"
              stroke="var(--o-ink-4)"
              strokeWidth="1.5"
              strokeDasharray="3 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path d={areaPath(data, max)} fill={`url(#fill-${id})`} />
          <path d={linePath(data, max)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>

        {/* end dot (HTML so it stays round) */}
        <span
          className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-4 ring-current/10"
          style={{ left: "100%", top: `${yPct(last)}%` }}
        />

        {/* hover layer */}
        <div className="absolute inset-0 flex" onMouseLeave={() => setHover(null)}>
          {data.map((_, i) => (
            <div key={i} className="h-full flex-1" onMouseEnter={() => setHover(i)} />
          ))}
        </div>
        {hover !== null && (
          <>
            <span className="pointer-events-none absolute inset-y-0 w-px bg-[var(--o-ink)]/20" style={{ left: `${xPct(hover)}%` }} />
            <span
              className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-2 ring-white"
              style={{ left: `${xPct(hover)}%`, top: `${yPct(data[hover])}%` }}
            />
            <div
              className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-lg bg-white px-3 py-2.5 text-xs text-[var(--o-ink)] shadow-[var(--sh-o-menu)]"
              style={xPct(hover) > 60 ? { right: `${100 - xPct(hover) + 2}%` } : { left: `${xPct(hover) + 2}%` }}
            >
              {labels && <div className="mb-1.5 font-medium">{labels[hover]}</div>}
              <div className="flex items-center gap-2">
                <span className="h-0.5 w-3 rounded bg-current" />
                <span className="text-[var(--o-ink-3)]">{seriesLabel}</span>
                <span className="ml-auto font-mono font-medium tabular-nums">{format(data[hover])}</span>
              </div>
              {previous && (
                <div className="mt-1 flex items-center gap-2">
                  <span className="h-0.5 w-3 bg-[repeating-linear-gradient(90deg,#9aa2ac_0_3px,transparent_3px_6px)]" />
                  <span className="text-[var(--o-ink-3)]">{previousLabel}</span>
                  <span className="ml-auto font-mono font-medium tabular-nums">{format(previous[hover] ?? 0)}</span>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {labels && (
        <div className="relative ml-10 mt-2 h-4 text-[11px] text-[var(--o-ink-3)] tabular-nums">
          {labels.map((l, i) =>
            (i % axisEvery === 0 && labels.length - 1 - i >= axisEvery / 2) || i === labels.length - 1 ? (
              <span
                key={i}
                className={cn("absolute whitespace-nowrap", i === 0 ? "" : i === labels.length - 1 ? "-translate-x-full" : "-translate-x-1/2")}
                style={{ left: `${xPct(i)}%` }}
              >
                {l}
              </span>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
}

/** Legend swatches for AreaChart: solid line + dashed previous. */
export function AreaLegend({ className, current = "This period", previous = "Previous period" }: { className?: string; current?: string; previous?: string }) {
  return (
    <div className={cn("flex items-center gap-4 text-xs text-[var(--o-ink-3)]", className)}>
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-3 rounded bg-current" />
        {current}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-3 bg-[repeating-linear-gradient(90deg,#737373_0_3px,transparent_3px_6px)]" />
        {previous}
      </span>
    </div>
  );
}
