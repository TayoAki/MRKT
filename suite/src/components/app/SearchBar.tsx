"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Optic frosted "address bar" search (SITE_SPEC 5.3). `/` focuses it from anywhere on
 * the page (ignored while typing in another field). Put quiet tool buttons and the final
 * ink button in `tools`.
 */
export function SearchBar({
  value,
  onChange,
  onSubmit,
  placeholder = "Search",
  tools,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  tools?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      e.preventDefault();
      ref.current?.focus();
      ref.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className={cn(
        "relative flex min-h-[50px] items-center gap-1 rounded-[14px] bg-[var(--o-bar-face)] py-[5px] pr-[5px] pl-4 shadow-[var(--sh-o-lens)] backdrop-blur-[24px] backdrop-saturate-[1.8] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--o-accent)]",
        "before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:bg-[linear-gradient(142deg,rgba(255,255,255,.55)_0%,transparent_35%)] before:shadow-[inset_0_0_0_1px_rgba(255,255,255,.75),inset_.923px_1.182px_0_0_rgba(255,255,255,.95)]",
        className,
      )}
    >
      <MagnifyingGlass className="relative size-[18px] shrink-0 text-[var(--o-ink-3)]" />
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="relative min-w-0 flex-1 bg-transparent px-2 text-[15px] font-medium text-[var(--o-ink)] outline-none placeholder:text-[var(--o-ink-4)]"
      />
      {tools && <div className="relative flex h-10 shrink-0 items-center gap-0.5">{tools}</div>}
    </form>
  );
}

/** Quiet tool button for the search bar. */
export function BarTool({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="hidden h-10 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-medium text-[var(--o-ink)] hover:bg-[var(--o-hover)] sm:flex [&_svg]:size-4 [&_svg]:text-[var(--o-ink-3)]"
    >
      {children}
    </button>
  );
}
