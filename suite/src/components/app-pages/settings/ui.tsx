"use client";

import { Check, Copy, X } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

/* Shared Optic form parts for the Settings screen (SITE_SPEC 2.1 desk tokens, 5.3 primitives). */

export const FIELD =
  "h-8 w-full rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none transition-shadow placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)] disabled:cursor-not-allowed disabled:opacity-60";

export const TEXTAREA = cn(FIELD, "h-auto min-h-[64px] resize-y py-1.5 leading-5");

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("grid content-start gap-1.5", className)}>
      <span className="text-xs font-medium text-[var(--o-ink-2)]">{label}</span>
      {children}
      {hint && <span className="text-xs text-[var(--o-ink-3)]">{hint}</span>}
    </label>
  );
}

/** Panel body copy. */
export function Lede({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("max-w-[620px] text-[13px] text-[var(--o-ink-2)]", className)}>{children}</p>;
}

/** Bottom action row inside a panel. */
export function PanelFoot({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-end gap-2 px-5 py-3 shadow-[inset_0_1px_0_var(--o-line)]">
      {note && <div className="mr-auto text-xs text-[var(--o-ink-3)]">{note}</div>}
      {children}
    </div>
  );
}

/** Destructive primary button (red fill), for confirm dialogs. */
export function DangerButton({ children, ...rest }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...rest}
      className="inline-flex h-8 items-center justify-center gap-2 rounded-[9px] bg-[var(--o-bad)] px-3 text-[13px] font-medium whitespace-nowrap text-white transition-[filter,scale] duration-150 outline-none hover:brightness-110 focus-visible:ring-3 focus-visible:ring-[var(--o-bad)]/30 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** Modal dialog (Optic float face over the scrim). Esc and the scrim close it. */
export function Dialog({
  title,
  onClose,
  children,
  width = 440,
  busy,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  /** While true, Esc/scrim don't close (an action is running). */
  busy?: boolean;
}) {
  const labelId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  useEffect(() => {
    closeRef.current = onClose;
    busyRef.current = busy;
  });
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = panel.current?.querySelector<HTMLElement>("input, select, textarea, [data-autofocus]");
    (first ?? panel.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        if (!busyRef.current) closeRef.current();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      prev?.focus?.();
    };
  }, []);
  return (
    <>
      <div
        className="fixed inset-0 z-40 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]"
        onClick={() => !busy && onClose()}
        aria-hidden
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        tabIndex={-1}
        style={{ width }}
        className="fixed top-[12vh] left-1/2 z-50 max-w-[calc(100vw-24px)] -translate-x-1/2 animate-pop rounded-[18px] bg-[var(--o-float-face)] p-6 text-[13px] shadow-[var(--sh-o-menu)] outline-none backdrop-blur-[28px]"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={labelId} className="text-[15px] font-semibold text-[var(--o-ink)]">
            {title}
          </h2>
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

/** Yes/no confirmation with a destructive action. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
  busy,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
}) {
  return (
    <Dialog title={title} onClose={onClose} busy={busy}>
      <div className="mt-2 text-[13px] text-[var(--o-ink-2)]">{children}</div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="raised" size="app" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <DangerButton onClick={onConfirm} disabled={busy} data-autofocus>
          {busy ? "Working…" : confirmLabel}
        </DangerButton>
      </div>
    </Dialog>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for insecure contexts.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** Read-only monospace value with a copy button. */
export function CopyField({ value, label = "Copy", multiline, className }: { value: string; label?: string; multiline?: boolean; className?: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-[9px] bg-[var(--o-fill)] py-1.5 pr-1.5 pl-3 shadow-[inset_0_0_0_1px_var(--o-line-2)]",
        className,
      )}
    >
      <code
        className={cn(
          "min-w-0 flex-1 py-[3px] font-mono text-[12px] leading-[18px] text-[var(--o-ink)] select-all",
          multiline ? "break-all whitespace-pre-wrap" : "truncate",
        )}
      >
        {value}
      </code>
      <Button
        variant="raised"
        size="sm"
        className="shrink-0"
        onClick={async () => {
          const ok = await copyText(value);
          setCopied(ok);
          toast(ok ? "Copied to clipboard" : "Couldn't copy. Select the text and copy it.");
        }}
      >
        {copied ? <Check weight="bold" /> : <Copy />}
        {copied ? "Copied" : label}
      </Button>
    </div>
  );
}

/** Small status line: colored dot + text (Optic). */
export function StatusLine({ tone, children }: { tone: "good" | "warn" | "neutral" | "info"; children: ReactNode }) {
  const color = { good: "#00bb7f", warn: "#f99c00", neutral: "#9f9fa9", info: "#00a5ef" }[tone];
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--o-ink)]">
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}
