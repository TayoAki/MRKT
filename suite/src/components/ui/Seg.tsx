"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type SegOption<T extends string> = { value: T; label: ReactNode; icon?: ReactNode };

/**
 * Segmented control (SITE_SPEC 5.2).
 * - `paper`: MailCheap pill tabs (marketing).
 * - `app`: Optic recessed well (product UI).
 */
export function Seg<T extends string>({
  options,
  value,
  onChange,
  variant = "app",
  className,
  itemClassName,
  ariaLabel,
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  variant?: "paper" | "app";
  className?: string;
  itemClassName?: string;
  ariaLabel?: string;
}) {
  const paper = variant === "paper";
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        paper
          ? "inline-flex items-center gap-1 rounded-full bg-foreground/[0.045] p-1 ring-1 ring-foreground/[0.06]"
          : "inline-flex items-center rounded-[9px] bg-[var(--o-well)] p-[3px]",
        className,
      )}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative inline-flex items-center justify-center whitespace-nowrap transition-[color,background-color,box-shadow,scale] duration-150",
              paper
                ? cn(
                    "h-9 gap-2 rounded-full px-4 text-sm font-medium active:scale-[0.97]",
                    active ? "bg-card text-foreground shadow-border" : "text-muted-foreground hover:text-foreground",
                  )
                : cn(
                    "h-[26px] gap-1.5 rounded-[6px] px-2.5 text-[12px] font-medium",
                    active
                      ? "bg-white text-[var(--o-ink)] shadow-[0_1px_2px_rgba(22,40,58,.12),inset_0_0_0_1px_rgba(20,36,52,.08)]"
                      : "text-[var(--o-ink-2)] hover:text-[var(--o-ink)]",
                  ),
              itemClassName,
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
