"use client";

import { ArrowDown, Check, Minus } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { INTENT_COLOR, INTENT_LABEL, kdBand, type Intent } from "@/lib/mock/keywords";

/* Optic building blocks shared by the SEO screens (SITE_SPEC 7.10–7.11, research/openseo.md §6.8). */

/** 16px checkbox, radius 4, ring `--o-box-edge`; checked = accent fill + white tick. */
export function Checkbox({
  checked,
  indeterminate,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (next: boolean, e: React.MouseEvent) => void;
  label: string;
  className?: string;
}) {
  const on = checked || indeterminate;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked, e);
      }}
      className={cn(
        "grid size-4 shrink-0 place-items-center rounded-[4px] transition-[background-color,box-shadow] duration-100 outline-none focus-visible:ring-2 focus-visible:ring-[var(--o-accent)] focus-visible:ring-offset-1",
        on
          ? "bg-[var(--o-accent)] text-white shadow-[inset_0_0_0_1px_rgba(6,40,110,.35)]"
          : "bg-white shadow-[inset_0_0_0_1px_var(--o-box-edge)] hover:shadow-[inset_0_0_0_1px_var(--o-ink-3)]",
        className,
      )}
    >
      {indeterminate ? <Minus size={11} weight="bold" /> : checked ? <Check size={11} weight="bold" /> : null}
    </button>
  );
}

/** KD mini bar (28×4, fill `max(4,kd)%` in the band color) + number. */
export function Difficulty({ kd }: { kd: number }) {
  const band = kdBand(kd);
  return (
    <span className="flex items-center justify-end gap-2.5" title={`${band.label} · ${kd} of 100`}>
      <span className="h-1 w-7 overflow-hidden rounded-sm bg-[var(--o-track)]">
        <i className="block h-full rounded-[inherit]" style={{ width: `${Math.max(4, kd)}%`, background: band.fill }} />
      </span>
      <span className="w-5 text-right tabular-nums">{kd}</span>
    </span>
  );
}

/** Intent dot (6px) + word in ink-2. */
export function IntentLabel({ intent, className }: { intent: Intent; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2 text-[var(--o-ink-2)]", className)}>
      <i className="size-1.5 shrink-0 rounded-full" style={{ background: INTENT_COLOR[intent] }} />
      <span className="truncate">{INTENT_LABEL[intent]}</span>
    </span>
  );
}

/** `aria-sort` value for the columnheader that holds a SortHeader. */
export function ariaSort(sorted: boolean, dir: "asc" | "desc"): "ascending" | "descending" | undefined {
  return sorted ? (dir === "asc" ? "ascending" : "descending") : undefined;
}

/** Sortable column header: 12px arrow at opacity 0 → .5 on hover → 1 when sorted. */
export function SortHeader({
  label,
  sorted,
  dir,
  onClick,
  numeric,
  className,
}: {
  label: string;
  sorted: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
  numeric?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-sorted={sorted ? dir : undefined}
      className={cn(
        "group/th flex h-9 w-full min-w-0 items-center gap-1 px-3 text-xs font-medium whitespace-nowrap transition-colors duration-100 outline-none focus-visible:rounded-[6px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--o-accent)]",
        numeric ? "justify-end" : "justify-start",
        sorted ? "text-[var(--o-ink)]" : "text-[var(--o-ink-3)] hover:text-[var(--o-ink)]",
        className,
      )}
    >
      <span className={cn("min-w-0", numeric ? "relative" : "truncate")}>
        {/* Right-aligned labels keep their place: the arrow hangs off their left edge. */}
        {numeric && (
          <ArrowDown
            size={12}
            weight="bold"
            className={cn(
              "absolute top-1/2 right-[calc(100%+4px)] -translate-y-1/2 transition-[opacity,transform] duration-150",
              sorted ? "opacity-100" : "opacity-0 group-hover/th:opacity-50",
              sorted && dir === "asc" && "-translate-y-1/2 -scale-y-100",
            )}
          />
        )}
        {label}
      </span>
      {!numeric && (
        <ArrowDown
          size={12}
          weight="bold"
          className={cn(
            "shrink-0 transition-[opacity,transform] duration-150",
            sorted ? "opacity-100" : "opacity-0 group-hover/th:opacity-50",
            sorted && dir === "asc" && "-scale-y-100",
          )}
        />
      )}
    </button>
  );
}

/** Closes a popover on outside pointer-down and Esc. */
function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open, close, ref]);
}

export type MenuOption = { value: string; label: ReactNode; hint?: ReactNode; icon?: ReactNode };

/**
 * Optic menu: frosted popover (radius 14, menu face, blur 24 + saturate 1.8, o-menu shadow),
 * 32px items with radius 9; the selected item carries a check.
 */
export function MenuButton({
  trigger,
  triggerClassName,
  options,
  value,
  onSelect,
  align = "start",
  heading,
  width = 200,
  ariaLabel,
}: {
  trigger: ReactNode;
  triggerClassName?: string;
  options: MenuOption[];
  value?: string;
  onSelect: (value: string) => void;
  align?: "start" | "end";
  heading?: ReactNode;
  width?: number;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), ref);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
        className={cn(triggerClassName, open && "bg-[var(--o-hover)]")}
      >
        {trigger}
      </button>
      {open && (
        <div
          role="menu"
          style={{ width } as CSSProperties}
          className={cn(
            "absolute top-[calc(100%+6px)] z-30 animate-pop rounded-[14px] bg-[var(--o-menu-face)] p-1 text-[13px] shadow-[var(--sh-o-menu)] backdrop-blur-[24px] backdrop-saturate-[1.8] [--gap:0ms]",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          {heading && <div className="px-2.5 pt-1.5 pb-1 text-xs text-[var(--o-ink-3)]">{heading}</div>}
          {options.map((o) => {
            const selected = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  onSelect(o.value);
                  setOpen(false);
                }}
                className="flex min-h-8 w-full items-center gap-2 rounded-[9px] px-2.5 text-left font-medium text-[var(--o-ink)] hover:bg-[var(--o-hover)] hover:shadow-[inset_0_0_0_1px_var(--o-line)] [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-[var(--o-ink-3)]"
              >
                {o.icon}
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.hint && <span className="text-xs font-normal text-[var(--o-ink-3)] tabular-nums">{o.hint}</span>}
                {selected && <Check size={14} weight="bold" className="!text-[var(--o-accent)]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** One progress sign (Optic JobMeter): min 164px, fill grows as an accent tint with a 2px accent bottom line. */
export function JobMeter({ label, done, total }: { label: string; done: number; total: number }) {
  const pct = Math.min(100, Math.round((done / total) * 100));
  return (
    <span
      role="progressbar"
      aria-valuenow={done}
      aria-valuemin={0}
      aria-valuemax={total}
      className="relative inline-flex h-8 min-w-[164px] items-center justify-between gap-3 overflow-hidden rounded-[9px] bg-[var(--o-raised)] px-3 text-[13px] font-medium shadow-[var(--sh-o-raised)]"
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 bg-[var(--o-accent-tint)] shadow-[inset_0_-2px_0_var(--o-accent)] transition-[width] duration-[600ms] ease-[cubic-bezier(.2,.8,.2,1)]"
        style={{ width: `${pct}%` }}
      />
      <span className="relative">{label}</span>
      <span className="relative text-xs text-[var(--o-ink-3)] tabular-nums">
        {done} of {total}
      </span>
    </span>
  );
}

/** Quiet tool-button classes (search bar / panel heads). */
export const quietTool =
  "flex h-10 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-medium text-[var(--o-ink)] transition-colors hover:bg-[var(--o-hover)] [&_svg]:size-4 [&_svg]:text-[var(--o-ink-3)]";

/** Small quiet button (28px). */
export const quietSm =
  "inline-flex h-7 items-center gap-1.5 rounded-[9px] px-2 text-[13px] font-medium text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)] [&_svg]:size-4 [&_svg]:text-[var(--o-ink-3)]";

/** Raised secondary button, app size (32px) and small (28px). */
export const raised =
  "inline-flex h-8 items-center gap-1.5 rounded-[9px] bg-[var(--o-raised)] px-3 text-[13px] font-medium text-[var(--o-ink)] shadow-[var(--sh-o-raised)] transition-[background-color,scale] duration-150 hover:bg-white active:scale-[0.96] [&_svg]:size-4 [&_svg]:text-[var(--o-ink-2)]";
export const raisedSm =
  "inline-flex h-7 items-center gap-1.5 rounded-[8px] bg-[var(--o-raised)] px-2.5 text-[13px] font-medium text-[var(--o-ink)] shadow-[var(--sh-o-raised)] transition-[background-color,scale] duration-150 hover:bg-white active:scale-[0.96] [&_svg]:size-3.5 [&_svg]:text-[var(--o-ink-2)]";
export const inkBtn =
  "inline-flex h-8 items-center gap-1.5 rounded-[9px] bg-[#171717] px-3 text-[13px] font-medium text-white transition-[background-color,scale] duration-150 hover:bg-[#171717]/85 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4";

/** Copies text; resolves even where the clipboard API is unavailable. */
export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    /* clipboard blocked (insecure context or permissions); the toast still confirms intent */
  }
}
