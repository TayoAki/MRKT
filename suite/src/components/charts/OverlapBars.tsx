"use client";

import { useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { niceMax } from "./scale";

export type OverlapPoint = { label: string; back: number; front: number };

/**
 * Umami overlapping two-series bars (SITE_SPEC 5.4): back series (views) behind front series
 * (visitors) in one slot. Horizontal gridlines only, hover band + tooltip, legend toggles.
 */
export function OverlapBars({
  data,
  color = "#12a594",
  backLabel = "Views",
  frontLabel = "Visitors",
  heightClass = "h-[320px]",
  onBarClick,
  highlight,
  className,
}: {
  data: OverlapPoint[];
  color?: string;
  backLabel?: string;
  frontLabel?: string;
  heightClass?: string;
  onBarClick?: (index: number) => void;
  highlight?: number | null;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, setHidden] = useState<{ back: boolean; front: boolean }>({ back: false, front: false });
  const max = niceMax(Math.max(...data.map((d) => Math.max(hidden.back ? 0 : d.back, hidden.front ? 0 : d.front)), 1));
  const ticks = 4;
  const axisEvery = Math.max(1, Math.round(data.length / 6));
  const fmt = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(v));

  return (
    <div className={cn("relative", className)} style={{ "--bar": color } as CSSProperties}>
      <div className={cn("relative ml-10", heightClass)}>
        {Array.from({ length: ticks + 1 }, (_, i) => (
          <div key={i} className="absolute inset-x-0" style={{ top: `${(i / ticks) * 100}%` }}>
            <div className="border-t border-[rgba(20,36,52,.08)]" />
            <span className="absolute -left-10 w-8 -translate-y-1/2 text-right text-[12px] text-[#666] tabular-nums">
              {fmt(Math.round((max / ticks) * (ticks - i)))}
            </span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end" onMouseLeave={() => setHover(null)}>
          {data.map((d, i) => {
            const active = hover === i || highlight === i;
            return (
              <button
                type="button"
                key={i}
                aria-label={`${d.label}: ${d.front} ${frontLabel.toLowerCase()}, ${d.back} ${backLabel.toLowerCase()}`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => onBarClick?.(i)}
                className={cn("relative flex h-full flex-1 items-end justify-center outline-none", active && "bg-[rgba(20,36,52,.04)]")}
              >
                {!hidden.back && (
                  <span
                    className="absolute bottom-0 w-[90%] origin-bottom animate-rise border"
                    style={{
                      height: `${(d.back / max) * 100}%`,
                      background: `color-mix(in oklab, var(--bar) ${active ? 70 : 40}%, transparent)`,
                      borderColor: `color-mix(in oklab, var(--bar) 70%, transparent)`,
                      "--i": i,
                    } as CSSProperties}
                  />
                )}
                {!hidden.front && (
                  <span
                    className="absolute bottom-0 w-[70%] origin-bottom animate-rise border"
                    style={{
                      height: `${(d.front / max) * 100}%`,
                      background: `color-mix(in oklab, var(--bar) ${active ? 90 : 60}%, transparent)`,
                      borderColor: `color-mix(in oklab, var(--bar) 90%, transparent)`,
                      "--i": i,
                    } as CSSProperties}
                  />
                )}
              </button>
            );
          })}
        </div>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 grid min-w-32 gap-1.5 rounded-lg border border-[var(--o-line)] bg-white px-2.5 py-1.5 text-xs shadow-xl"
            style={
              hover / data.length > 0.6
                ? { right: `${100 - (hover / data.length) * 100 + 1}%` }
                : { left: `${((hover + 1) / data.length) * 100 + 1}%` }
            }
          >
            <div className="font-semibold text-[var(--o-ink)]">{data[hover].label}</div>
            {[
              { k: frontLabel, v: data[hover].front, a: 80 },
              { k: backLabel, v: data[hover].back, a: 45 },
            ].map((row) => (
              <div key={row.k} className="flex items-center gap-2">
                <span className="size-2.5 rounded-[2px]" style={{ background: `color-mix(in oklab, var(--bar) ${row.a}%, transparent)` }} />
                <span className="text-[var(--o-ink-3)]">{row.k}</span>
                <span className="ml-auto pl-3 font-mono font-medium text-[var(--o-ink)] tabular-nums">{row.v.toLocaleString("en-US")}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="relative ml-10 mt-2 flex h-4 text-[12px] text-[#666]">
        {data.map((d, i) => (
          <span key={i} className="flex-1 text-center whitespace-nowrap">
            {i % axisEvery === 0 ? d.label : ""}
          </span>
        ))}
      </div>
      <div className="mt-4 flex justify-center gap-5 text-[13px] text-[var(--o-ink-2)]">
        {(
          [
            { key: "front", label: frontLabel, a: 80 },
            { key: "back", label: backLabel, a: 45 },
          ] as const
        ).map((l) => (
          <button
            key={l.key}
            type="button"
            onClick={() => setHidden((h) => ({ ...h, [l.key]: !h[l.key] }))}
            className={cn("flex items-center gap-2", hidden[l.key] && "opacity-40 line-through")}
          >
            <span className="size-2 rounded-full" style={{ background: `color-mix(in oklab, var(--bar) ${l.a}%, transparent)` }} />
            {l.label}
          </button>
        ))}
      </div>
    </div>
  );
}
