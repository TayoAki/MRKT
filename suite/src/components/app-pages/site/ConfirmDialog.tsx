"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";

/** Small modal confirmation (Optic float face over the scrim). Esc or the scrim cancels. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  danger,
  pending,
  onConfirm,
  onCancel,
}: {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onCancel]);

  return (
    <>
      <div className="fixed inset-0 z-[55] animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={onCancel} aria-hidden />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="fixed top-[18vh] left-1/2 z-[56] w-[400px] max-w-[calc(100vw-24px)] -translate-x-1/2 animate-pop rounded-[18px] bg-[var(--o-float-face)] p-6 text-[13px] shadow-[var(--sh-o-menu)] backdrop-blur-[28px] [--gap:0ms]"
      >
        <h2 className="text-[15px] font-semibold text-[var(--o-ink)]">{title}</h2>
        {children && <div className="mt-2 text-[13px] leading-5 text-[var(--o-ink-2)]">{children}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="raised" size="app" onClick={onCancel}>
            Cancel
          </Button>
          <button
            ref={confirmRef}
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className={cn(
              "inline-flex h-8 items-center rounded-[9px] px-3 text-[13px] font-medium text-white transition-[background-color,scale] duration-150 outline-none focus-visible:ring-3 focus-visible:ring-[var(--o-accent)]/30 active:scale-[0.96] disabled:opacity-50",
              danger ? "bg-[var(--o-bad)] hover:bg-[#a52e25]" : "bg-[#171717] hover:bg-[#171717]/85",
            )}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}
