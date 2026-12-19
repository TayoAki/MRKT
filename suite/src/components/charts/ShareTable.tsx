import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type ShareRow = { key: string; label: ReactNode; count: number };

/**
 * Umami metric table with share bars (SITE_SPEC 5.4). Pass `onRowClick` from a client
 * parent to make labels add filters.
 */
export function ShareTable({
  rows,
  head = "Name",
  metric = "Visitors",
  color = "#12a594",
  limit = 8,
  onRowClick,
  footer,
  className,
}: {
  rows: ShareRow[];
  head?: ReactNode;
  metric?: ReactNode;
  color?: string;
  limit?: number;
  onRowClick?: (row: ShareRow) => void;
  footer?: ReactNode;
  className?: string;
}) {
  const total = rows.reduce((s, r) => s + r.count, 0) || 1;
  const shown = rows.slice(0, limit);
  return (
    <div className={cn("text-[13px]", className)} style={{ "--bar": color } as CSSProperties}>
      <div className="grid h-10 grid-cols-[1fr_136px_88px] items-center bg-[var(--o-fill)]/50 px-4 font-medium text-[var(--o-ink-2)] shadow-[inset_0_-1px_0_var(--o-line)]">
        <span>{head}</span>
        <span />
        <span className="text-right">{metric}</span>
      </div>
      {shown.map((r) => {
        const pct = (r.count / total) * 100;
        const label = <span className="flex min-w-0 items-center gap-2 truncate text-[var(--o-ink)]">{r.label}</span>;
        return (
          <div
            key={r.key}
            className="grid h-[37px] grid-cols-[1fr_136px_88px] items-center px-4 shadow-[inset_0_-1px_0_var(--o-line)] hover:bg-[var(--o-hover)]"
          >
            {onRowClick ? (
              <button type="button" onClick={() => onRowClick(r)} className="min-w-0 text-left hover:underline hover:underline-offset-2">
                {label}
              </button>
            ) : (
              label
            )}
            <span className="flex items-center justify-end gap-3 pr-3">
              <span className="h-1.5 w-[68px] overflow-hidden rounded-full bg-[var(--o-track)]">
                <span className="block h-full origin-left animate-fill rounded-full bg-[var(--bar)]" style={{ width: `${pct}%` }} />
              </span>
              <span className="min-w-10 text-right text-[var(--o-ink-3)] tabular-nums">{pct.toFixed(0)}%</span>
            </span>
            <span className="pl-3 text-right font-bold text-[var(--o-ink)] tabular-nums shadow-[inset_1px_0_0_var(--o-line-2)]">
              {r.count.toLocaleString("en-US")}
            </span>
          </div>
        );
      })}
      {footer ?? (
        <div className="flex h-10 items-center px-4 text-[var(--o-ink-2)]">
          <span className="hover:text-[var(--o-ink)]">More →</span>
        </div>
      )}
    </div>
  );
}
