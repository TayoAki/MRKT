import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { Delta } from "@/components/ui/parts";

const CELLS = [
  { label: "Visitors", value: "24.9K", delta: 12 },
  { label: "Views", value: "78.2K", delta: 15 },
  { label: "Bounce rate", value: "38%", delta: -4, invert: true },
  { label: "Signups", value: "412", delta: 21 },
];

const BARS = [702, 760, 548, 512, 812, 846, 871, 905, 884, 642, 598, 948, 990, 1046];
const MAX = 1100;

/** Bento Analytics visual: a 4-cell Umami strip over 14 days of bars that rise on hover. */
export function AnalyticsTile() {
  return (
    <div className="w-full overflow-hidden rounded-xl bg-card shadow-border">
      <div className="-mr-px -mb-px grid grid-cols-2 sm:grid-cols-4">
        {CELLS.map((c) => (
          <div
            key={c.label}
            className="flex flex-col gap-1.5 px-4 py-3 shadow-[inset_-1px_0_0_var(--o-line),inset_0_-1px_0_var(--o-line)]"
          >
            <span className="text-[12px] font-medium text-[var(--o-ink-3)]">{c.label}</span>
            <span className="text-[22px] leading-7 font-bold tracking-[-0.02em] tabular-nums">{c.value}</span>
            <span>
              <Delta value={c.delta} invert={c.invert} />
            </span>
          </div>
        ))}
      </div>
      <div className="px-4 pt-5 pb-3">
        <div className="flex h-28 items-end gap-1 sm:gap-1.5" aria-hidden>
          {BARS.map((v, i) => (
            <span
              key={i}
              className={cn(
                "flex-1 origin-bottom rounded-t-[3px] border tile-hover:animate-rise",
                i === BARS.length - 1
                  ? "border-[#12a594] bg-[#12a594]"
                  : "border-[#12a594]/70 bg-[#12a594]/45",
              )}
              style={{ height: `${(v / MAX) * 100}%`, "--i": i } as CSSProperties}
            />
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-[var(--o-ink-3)] tabular-nums">
          <span>Dec 4</span>
          <span>Dec 10</span>
          <span>Today</span>
        </div>
      </div>
    </div>
  );
}
