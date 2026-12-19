"use client";

import { useState, type CSSProperties, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { niceMax } from "@/components/charts/scale";
import type { SeriesPoint } from "./types";

const TICKS = 3;

/**
 * MailCheap "emails sent per day" bars (SITE_SPEC 7.4): ink bars in front of the same stretch of the
 * period before as ghost bars, dashed gridlines, a hover band with a tooltip, and "Today" under the
 * live bar.
 */
export function SendsChart({
  current,
  previous,
  days,
  previousDays,
}: {
  current: number[];
  previous: number[];
  days: SeriesPoint[];
  previousDays: SeriesPoint[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const n = current.length;
  // At least one email per tick, so small counts never show fractional gridlines.
  const max = Math.max(TICKS, niceMax(Math.max(...current, ...previous), TICKS));
  const ticks = Array.from({ length: TICKS + 1 }, (_, i) => (max / TICKS) * i);
  const widest = ticks.map((t) => formatNumber(t)).reduce((a, b) => (b.length > a.length ? b : a), "");
  const pct = (v: number) => `${(v / max) * 100}%`;
  const xOf = (i: number) => (i + 0.5) / n;

  // About five date labels, counted back from the live bar, which reads "Today".
  const step = n <= 7 ? 1 : 7;
  const xLabels: { index: number; label: string; today?: boolean; phoneHidden?: boolean }[] = [];
  for (let i = n - 1, pos = 0; i >= 0; i -= step, pos++) {
    xLabels.push(
      i === n - 1
        ? { index: i, label: "Today", today: true }
        : { index: i, label: n <= 7 ? days[i].title.slice(0, 3) : days[i].label, phoneHidden: pos % 2 === 1 },
    );
  }

  function track(e: PointerEvent<HTMLDivElement>) {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - left) / width) * n);
    setHover(Math.min(n - 1, Math.max(0, i)));
  }

  const total = current.reduce((a, b) => a + b, 0);
  const point = hover === null ? null : { x: xOf(hover), i: hover };

  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-3 text-[11px] text-[var(--o-ink-3)] tabular-nums">
      <div aria-hidden className="relative">
        <span className="invisible">{widest}</span>
        {ticks.map((t) => (
          <span key={t} className="absolute right-0 -translate-y-1/2 leading-none" style={{ top: `${100 - (t / max) * 100}%` }}>
            {formatNumber(t)}
          </span>
        ))}
      </div>

      <div className="relative h-36 sm:h-44">
        {ticks.map((t) => (
          <span key={t} aria-hidden className="absolute inset-x-0 border-t border-dashed border-[var(--o-line-2)]" style={{ top: `${100 - (t / max) * 100}%` }} />
        ))}
        <div
          role="img"
          aria-label={`${formatNumber(total)} emails sent`}
          className="absolute inset-0 flex items-end gap-[3px] sm:gap-1.5"
        >
          {current.map((v, i) => (
            <div key={days[i].key} className="relative mx-auto h-full w-full max-w-16 flex-1">
              <span className="absolute inset-x-0 bottom-0 rounded-t-[3px] bg-[var(--o-ink-3)]/15" style={{ height: pct(previous[i]) }} />
              <span
                className="absolute inset-x-0 bottom-0 min-h-0.5 origin-bottom animate-rise rounded-t-[3px] bg-[#171717]"
                style={{ height: pct(v), "--i": i * 0.5 } as CSSProperties}
              />
            </div>
          ))}
        </div>

        <div
          aria-hidden
          className="absolute inset-0 touch-pan-y"
          onPointerMove={track}
          onPointerDown={track}
          onPointerLeave={() => setHover(null)}
        >
          {point && (
            <>
              <span
                className="pointer-events-none absolute inset-y-0 -translate-x-1/2 rounded-md bg-[var(--o-ink)]/[0.05]"
                style={{ left: `${point.x * 100}%`, width: `${100 / n}%` }}
              />
              <div
                className="pointer-events-none absolute top-0 z-10 flex min-w-36 flex-col gap-1.5 rounded-lg bg-white px-3 py-2.5 text-xs whitespace-nowrap text-[var(--o-ink)] shadow-[var(--sh-o-menu)]"
                style={{
                  left: `${point.x * 100}%`,
                  transform: point.x < 0.5 ? "translateX(14px)" : "translateX(calc(-100% - 14px))",
                }}
              >
                <p className="font-medium">{days[point.i].title}</p>
                <p className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2 text-[var(--o-ink-3)]">
                    <span className="size-2.5 rounded-[3px] bg-[#171717]" />
                    Sent
                  </span>
                  <span className="font-medium tabular-nums">{formatNumber(current[point.i])}</span>
                </p>
                <p className="flex items-center justify-between gap-4">
                  <span className="flex items-center gap-2 text-[var(--o-ink-3)]">
                    <span className="size-2.5 rounded-[3px] bg-[var(--o-ink-3)]/25" />
                    {previousDays[point.i].title}
                  </span>
                  <span className="font-medium tabular-nums">{formatNumber(previous[point.i])}</span>
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      <div aria-hidden className="relative col-start-2 mt-3 h-3.5">
        {xLabels.map(({ index, label, today, phoneHidden }) => {
          const x = xOf(index);
          return (
            <span
              key={label + index}
              className={cn(
                "absolute top-0 leading-none whitespace-nowrap",
                today && "font-medium text-[#009767]",
                phoneHidden && "hidden sm:block",
              )}
              style={{ left: `${x * 100}%`, transform: `translateX(-${(today ? 0.5 : x) * 100}%)` }}
            >
              {label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
