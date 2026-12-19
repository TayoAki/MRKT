import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Umami section label: a two-tone rule (ink segment exactly as wide as the label, hairline for the
 * rest) with the label under the ink segment.
 */
export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-[fit-content(100%)_1fr] gap-y-[21px] pb-6 text-sm text-muted-foreground",
        "before:col-start-1 before:row-start-1 before:h-px before:bg-foreground before:content-['']",
        "after:col-start-2 after:row-start-1 after:h-px after:bg-border after:content-['']",
        className,
      )}
    >
      <span className="col-start-1 row-start-2">{children}</span>
    </div>
  );
}

/** Centered variant: just the mono label. */
export function MonoLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("font-mono text-[11px] tracking-wider text-muted-foreground uppercase", className)}>{children}</p>
  );
}

export const SECTION_H2 = "font-display text-[2.5rem] leading-[1.04] font-[420] tracking-[-0.02em] sm:text-5xl";
export const CONTAINER = "mx-auto max-w-[72rem] px-4 sm:px-6 lg:px-8";
