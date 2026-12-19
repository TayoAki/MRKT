import { cn } from "@/lib/cn";
import { linePath } from "./scale";

/** Tiny 2px line in currentColor (SITE_SPEC 5.4). */
export function Sparkline({ data, className }: { data: number[]; className?: string }) {
  const max = Math.max(...data, 1);
  const min = Math.min(...data);
  const norm = data.map((v) => v - min);
  return (
    <svg viewBox="0 0 96 32" preserveAspectRatio="none" className={cn("h-8 w-24", className)} aria-hidden>
      <path
        d={linePath(norm, Math.max(max - min, 1), 96, 30)}
        transform="translate(0 1)"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
