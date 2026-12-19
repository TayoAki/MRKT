import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Delta } from "@/components/ui/parts";

export type StripCell = {
  key: string;
  label: ReactNode;
  value: ReactNode;
  /** Percent change; omit to hide the pill. */
  delta?: number;
  deltaSuffix?: string;
  /** Lower is better (bounce rate, cost): flips the pill color. */
  invert?: boolean;
  href?: string;
};

/**
 * Umami joined metric strip (SITE_SPEC 5.3): one card, hairline-separated cells,
 * bold values and change pills. Pass `selected` + `onSelect` from a client parent to
 * make cells drive a chart (the selected cell gets a 2px accent underline).
 */
export function MetricStrip({
  cells,
  selected,
  onSelect,
  compact,
  className,
}: {
  cells: StripCell[];
  selected?: string;
  onSelect?: (key: string) => void;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-[14px] bg-white shadow-[var(--sh-o-panel)]", className)}>
      <div className="-mr-px -mb-px grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
        {cells.map((c) => {
          const isSel = selected === c.key;
          const body = (
            <>
              <span className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--o-ink-3)]">{c.label}</span>
              <span
                className={cn(
                  "font-bold tracking-[-0.02em] text-[var(--o-ink)] tabular-nums",
                  compact ? "text-[24px] leading-8" : "text-[32px] leading-10",
                )}
              >
                {c.value}
              </span>
              {c.delta !== undefined && (
                <span>
                  <Delta value={c.delta} invert={c.invert} suffix={c.deltaSuffix} />
                </span>
              )}
            </>
          );
          const cellClass = cn(
            "flex flex-col gap-2 text-left shadow-[inset_-1px_0_0_var(--o-line),inset_0_-1px_0_var(--o-line)] transition-colors",
            compact ? "px-5 py-3" : "px-6 py-4",
            isSel && "shadow-[inset_-1px_0_0_var(--o-line),inset_0_-2px_0_var(--o-accent)]",
            (onSelect || c.href) && "hover:bg-[var(--o-hover)]",
          );
          if (c.href) {
            return (
              <Link key={c.key} href={c.href} className={cellClass}>
                {body}
              </Link>
            );
          }
          if (onSelect) {
            return (
              <button key={c.key} type="button" onClick={() => onSelect(c.key)} aria-pressed={isSel} className={cellClass}>
                {body}
              </button>
            );
          }
          return (
            <div key={c.key} className={cellClass}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}
