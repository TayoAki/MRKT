"use client";

import { X } from "@phosphor-icons/react";
import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Optic modal dialog (frosted float face over a blurred scrim), as used across the app. Esc closes. */
export function Dialog({
  title,
  description,
  onClose,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Modal: Esc closes the dialog and nothing underneath.
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <>
      <div className="fixed inset-0 z-40 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "fixed top-[12vh] left-1/2 z-50 flex max-h-[80vh] w-[460px] max-w-[calc(100vw-24px)] -translate-x-1/2 animate-pop flex-col rounded-[18px] bg-[var(--o-float-face)] p-6 text-[13px] shadow-[var(--sh-o-menu)] backdrop-blur-[28px] [--gap:0ms]",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[var(--o-ink)]">{title}</h2>
            {description && <p className="mt-1 text-[13px] text-[var(--o-ink-2)]">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 -mr-2 grid size-8 shrink-0 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </>
  );
}

export const FIELD =
  "h-8 w-full rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none transition-shadow placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]";

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="flex items-baseline justify-between gap-2 text-xs font-medium text-[var(--o-ink-2)]">
        {label}
        {hint && <span className="font-normal text-[var(--o-ink-3)]">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
