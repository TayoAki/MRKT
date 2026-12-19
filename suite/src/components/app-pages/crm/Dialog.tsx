"use client";

import { X } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

/* Optic dialog shell (SITE_SPEC 2.1 float face + scrim, 18px radius) shared by the CRM dialogs. */

export const FIELD =
  "h-8 w-full rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none transition-shadow placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)] disabled:opacity-60";

export function Label({ text, children, className }: { text: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("grid gap-1.5", className)}>
      <span className="text-xs font-medium text-[var(--o-ink-2)]">{text}</span>
      {children}
    </label>
  );
}

/** Inline error under a form (Optic bad tint). */
export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-[9px] bg-[rgba(192,54,44,.08)] px-2.5 py-2 text-[13px] text-[#c0362c]">
      {children}
    </p>
  );
}

export function Dialog({
  label,
  title,
  description,
  onClose,
  children,
  width = 420,
  busy,
}: {
  label: string;
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  /** While true, Esc and the scrim don't close the dialog. */
  busy?: boolean;
}) {
  const busyRef = useRef(busy);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Widgets inside the dialog that use Esc themselves (search boxes) opt out.
      if ((e.target as HTMLElement | null)?.closest?.("[data-own-escape]")) return;
      // The dialog is modal: Esc closes it and nothing underneath.
      e.stopImmediatePropagation();
      if (!busyRef.current && !document.querySelector("[role=menu]")) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <>
      <div className="fixed inset-0 z-[45] animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={() => !busy && onClose()} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="fixed top-[12vh] left-1/2 z-50 max-h-[80vh] max-w-[calc(100vw-24px)] -translate-x-1/2 animate-pop overflow-y-auto rounded-[18px] bg-[var(--o-float-face)] p-6 text-[13px] shadow-[var(--sh-o-menu)] backdrop-blur-[28px] [--gap:0ms]"
        style={{ width }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[var(--o-ink)]">{title}</h2>
            {description && <p className="mt-1 text-[13px] text-[var(--o-ink-2)]">{description}</p>}
          </div>
          <button
            type="button"
            onClick={() => !busy && onClose()}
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

type ConfirmOptions = { title: string; body?: ReactNode; confirmLabel: string; danger?: boolean };

/** Promise-based confirm dialog: `const [dialog, confirm] = useConfirm(); if (await confirm({...})) …`. */
export function useConfirm(): [ReactNode, (opts: ConfirmOptions) => Promise<boolean>] {
  const [state, setState] = useState<{ opts: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);
  const ask = useCallback((opts: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ opts, resolve })), []);
  const close = useCallback(
    (ok: boolean) => {
      state?.resolve(ok);
      setState(null);
    },
    [state],
  );
  const cancel = useCallback(() => close(false), [close]);
  const el = state ? (
    <Dialog label={state.opts.title} title={state.opts.title} onClose={cancel} width={400}>
      {state.opts.body && <div className="mt-2 text-[13px] text-[var(--o-ink-2)]">{state.opts.body}</div>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="raised" size="app" onClick={cancel}>
          Cancel
        </Button>
        <Button
          variant="ink"
          size="app"
          autoFocus
          onClick={() => close(true)}
          className={state.opts.danger ? "bg-[#c0362c] hover:bg-[#c0362c]/85" : undefined}
        >
          {state.opts.confirmLabel}
        </Button>
      </div>
    </Dialog>
  ) : null;
  return [el, ask];
}
