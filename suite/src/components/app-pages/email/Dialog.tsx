"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

const noop = () => () => {};

/**
 * Optic dialog: frosted float face over the scrim. Esc and the scrim close it. Rendered into
 * document.body so animated (transformed) ancestors can't trap its fixed positioning.
 */
export function Dialog({
  onClose,
  labelledBy,
  label,
  className,
  children,
}: {
  onClose: () => void;
  labelledBy?: string;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div aria-hidden onClick={onClose} className="absolute inset-0 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-label={label}
        className={cn(
          "relative w-[420px] max-w-full animate-pop rounded-[18px] bg-[var(--o-float-face)] p-6 shadow-[var(--sh-o-menu)] backdrop-blur-[28px] [--gap:0ms]",
          className,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** A confirm dialog with a title, a sentence and two buttons. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  danger,
  pending,
  onConfirm,
  onClose,
}: {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog onClose={onClose} label={title}>
      <h2 className="text-[20px] leading-7 font-semibold tracking-[-0.01em]">{title}</h2>
      {children && <p className="mt-2 text-[13px] leading-5 text-[var(--o-ink-2)]">{children}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 items-center rounded-[9px] bg-[var(--o-raised)] px-3 text-[13px] font-medium text-[var(--o-ink)] shadow-[var(--sh-o-raised)] hover:bg-white"
        >
          Cancel
        </button>
        <button
          type="button"
          autoFocus
          disabled={pending}
          onClick={onConfirm}
          className={cn(
            "inline-flex h-8 items-center rounded-[9px] px-3 text-[13px] font-medium text-white transition-[background-color,scale] active:scale-[0.96] disabled:opacity-50",
            danger ? "bg-[var(--o-bad)] hover:bg-[var(--o-bad)]/85" : "bg-[#171717] hover:bg-[#171717]/85",
          )}
        >
          {pending ? "One moment…" : confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
