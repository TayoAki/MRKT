"use client";

import { Check } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

/**
 * Optic menu popover (SITE_SPEC 2.1 `o-menu`): frosted menu face, 14px radius, 32px items.
 * Anchored to an element with fixed positioning (portaled, so table overflow never clips it).
 * Arrow keys move between items, Esc and outside clicks close it.
 */
export function Menu({
  anchor,
  onClose,
  children,
  width = 220,
  align = "start",
  className,
  label,
}: {
  anchor: HTMLElement | null;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  align?: "start" | "end";
  className?: string;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!anchor) return;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const h = ref.current?.offsetHeight ?? 0;
      let left = align === "end" ? r.right - width : r.left;
      left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
      let top = r.bottom + 4;
      if (top + h > window.innerHeight - 8 && r.top - h - 4 > 8) top = r.top - h - 4;
      setPos({ top, left });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor, align, width]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor?.contains(t)) return;
      onClose();
    };
    const onScroll = (e: Event) => {
      if (ref.current?.contains(e.target as Node)) return;
      onClose();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [anchor, onClose]);

  // Focus the checked item (or the first) when the menu opens.
  useEffect(() => {
    if (!pos) return;
    const items = ref.current?.querySelectorAll<HTMLElement>("[role^=menuitem]");
    const checked = ref.current?.querySelector<HTMLElement>("[aria-checked=true]");
    (checked ?? items?.[0])?.focus({ preventScroll: true });
  }, [pos]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={(e) => {
        const items = [...(ref.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
        const i = items.indexOf(document.activeElement as HTMLElement);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          items[(i + 1) % items.length]?.focus();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          items[(i - 1 + items.length) % items.length]?.focus();
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        } else if (e.key === "Tab") {
          e.preventDefault();
          onClose();
        }
        e.stopPropagation();
      }}
      className={cn(
        "fixed z-[55] animate-pop rounded-[14px] bg-[var(--o-menu-face)] p-1 text-[13px] text-[var(--o-ink)] shadow-[var(--sh-o-menu)] backdrop-blur-[24px] backdrop-saturate-[1.8] [--gap:0ms]",
        className,
      )}
      style={{ width, top: pos?.top ?? -9999, left: pos?.left ?? -9999, visibility: pos ? "visible" : "hidden" }}
    >
      {children}
    </div>,
    document.body,
  );
}

/** One menu row: 32px, 9px radius, 13px/500; highlighted on hover and keyboard focus. */
export function MenuItem({
  children,
  onSelect,
  checked,
  check = "mark",
  icon,
  hint,
  danger,
}: {
  children: ReactNode;
  onSelect: () => void;
  /** Shows a check (single select) or a checkbox (multi select). */
  checked?: boolean;
  check?: "mark" | "box";
  icon?: ReactNode;
  hint?: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role={check === "box" ? "menuitemcheckbox" : checked !== undefined ? "menuitemradio" : "menuitem"}
      aria-checked={checked}
      onClick={onSelect}
      className={cn(
        "flex min-h-8 w-full items-center gap-2 rounded-[9px] px-2 text-left font-medium outline-none",
        "hover:bg-[var(--o-hover)] hover:shadow-[inset_0_0_0_1px_rgba(20,36,52,.08)] focus-visible:bg-[var(--o-hover)] focus-visible:shadow-[inset_0_0_0_1px_rgba(20,36,52,.08)]",
        danger ? "text-[#c0362c]" : "text-[var(--o-ink)]",
      )}
    >
      {check === "box" && <Checkbox checked={!!checked} />}
      {icon && <span className="grid size-4 shrink-0 place-items-center text-[var(--o-ink-3)] [&_svg]:size-4">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint && <span className="ml-auto shrink-0 text-xs font-normal text-[var(--o-ink-3)]">{hint}</span>}
      {check === "mark" && checked && <Check size={14} weight="bold" className="ml-auto shrink-0 text-[var(--o-ink-2)]" />}
    </button>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2 pt-1.5 pb-1 text-[11px] font-semibold text-[var(--o-ink-3)]">{children}</div>;
}

export function MenuSep() {
  return <div className="my-1 h-px bg-[var(--o-line)]" />;
}

/** Twenty checkbox: 14px, blue when checked, dash when indeterminate. */
export function Checkbox({ checked, indeterminate, className }: { checked: boolean; indeterminate?: boolean; className?: string }) {
  const on = checked || indeterminate;
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-3.5 shrink-0 place-items-center rounded-[3px] border transition-colors",
        on ? "border-[#3e63dd] bg-[#3e63dd] text-white" : "border-[#d6d6d6] bg-white",
        className,
      )}
    >
      {indeterminate ? (
        <span className="h-[1.5px] w-2 rounded bg-white" />
      ) : checked ? (
        <svg viewBox="0 0 12 12" className="size-2.5">
          <path d="M2.5 6.2 5 8.6l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
    </span>
  );
}
