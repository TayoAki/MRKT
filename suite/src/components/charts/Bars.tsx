import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

/**
 * Optic CSS bar chart (SITE_SPEC 5.4). `color` sets `--bar` (defaults to the OpenSEO blue).
 * Bars rise in with `animate-rise` unless `still` is set. Server-safe; hover is pure CSS.
 */
export function Bars({
  data,
  labels,
  valueLabels,
  color = "#2f6fe0",
  heightClass = "h-[184px]",
  still,
  className,
}: {
  data: number[];
  labels: string[];
  /** Text above each bar; defaults to none. */
  valueLabels?: string[];
  color?: string;
  heightClass?: string;
  still?: boolean;
  className?: string;
}) {
  const max = Math.max(...data, 1);
  return (
    <div className={cn("relative", heightClass, className)} style={{ "--bar": color } as CSSProperties}>
      <div className="absolute inset-x-0 top-0 bottom-6 grid auto-cols-fr grid-flow-col border-b border-[var(--o-line-2)]">
        {data.map((v, i) => (
          <div key={i} className="group flex flex-col items-center justify-end">
            {valueLabels && (
              <span className="mb-1 text-xs text-[var(--o-ink-3)] tabular-nums transition-colors group-hover:text-[var(--o-ink)]">
                {valueLabels[i]}
              </span>
            )}
            <span
              className={cn(
                "block w-[min(56%,36px)] min-h-[2px] origin-bottom rounded-t bg-[var(--bar)] transition-[filter,box-shadow] duration-300 group-hover:brightness-110 group-hover:shadow-[0_0_14px_1px_color-mix(in_oklab,var(--bar)_40%,transparent),inset_0_1px_0_rgba(255,255,255,.35)]",
                !still && "animate-rise",
              )}
              style={{ height: `${(v / max) * 100}%`, "--i": i } as CSSProperties}
            />
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 grid h-6 auto-cols-fr grid-flow-col items-end text-center text-xs text-[var(--o-ink-3)]">
        {labels.map((l, i) => (
          <span key={i} className="truncate">
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}
