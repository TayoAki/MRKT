"use client";

import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Kbd } from "@/components/ui/parts";

/**
 * Optic selection dock (SITE_SPEC 5.3): a 64px area that opens below the table when rows
 * are checked, holding a frosted bar. Nothing covers content at rest. Esc clears.
 */
export function SelectionDock({
  count,
  onClear,
  children,
  noun = "selected",
}: {
  count: number;
  onClear: () => void;
  children?: ReactNode;
  noun?: string;
}) {
  const open = count > 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClear();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClear]);

  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows] duration-[220ms] ease-[cubic-bezier(.2,.8,.2,1)]",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
      aria-hidden={!open}
    >
      <div className="overflow-hidden">
        <div className="flex h-16 items-center justify-center">
          <div className="flex h-10 items-center gap-1 rounded-[14px] bg-[var(--o-float-face)] px-2 text-[13px] shadow-[var(--sh-o-menu)] backdrop-blur-[24px]">
            <span className="px-2 text-[var(--o-ink-2)]">
              <b className="font-semibold text-[var(--o-ink)] tabular-nums">{count}</b> {noun}
            </span>
            <span className="h-5 w-px bg-[var(--o-line-2)]" />
            {children}
            <span className="h-5 w-px bg-[var(--o-line-2)]" />
            <button
              type="button"
              onClick={onClear}
              className="flex h-8 items-center gap-1.5 rounded-[9px] px-2 text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]"
            >
              Clear <Kbd>Esc</Kbd>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Quiet action button for use inside the dock. */
export function DockAction({ children, onClick, danger }: { children: ReactNode; onClick?: () => void; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 font-medium hover:bg-[var(--o-hover)] [&_svg]:size-4",
        danger ? "text-[#c0362c]" : "text-[var(--o-ink)]",
      )}
    >
      {children}
    </button>
  );
}
