import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { TAG_COLORS, type TagColor } from "@/lib/modules";
import { hashString } from "@/lib/mock/random";

/* SITE_SPEC 5.2 — small shared parts. Server-safe (no hooks). */

const STATUS_DOTS = {
  good: "bg-[#00bb7f]",
  warn: "bg-[#f99c00]",
  bad: "bg-[#fb2c36]",
  info: "bg-[#00a5ef]",
  neutral: "bg-[#9f9fa9]",
} as const;
export type StatusTone = keyof typeof STATUS_DOTS;

/** MailCheap status badge: hairline pill + colored dot. */
export function StatusBadge({
  tone,
  children,
  compact,
  pulse,
  className,
}: {
  tone: StatusTone;
  children: ReactNode;
  compact?: boolean;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full font-medium whitespace-nowrap text-foreground/80 shadow-border",
        compact ? "h-5 gap-1.5 pr-2 pl-1.5 text-[11px]" : "h-6 gap-1.5 pr-2.5 pl-2 text-xs",
        className,
      )}
    >
      <span className="relative inline-flex size-1.5">
        {pulse && <span className={cn("absolute inset-0 animate-ping rounded-full opacity-75", STATUS_DOTS[tone])} />}
        <span className={cn("relative size-1.5 rounded-full", STATUS_DOTS[tone])} />
      </span>
      {children}
    </span>
  );
}

/** Twenty tag: Radix 11 text on Radix 3 background. */
export function Tag({ color, children, className }: { color: TagColor; children: ReactNode; className?: string }) {
  const c = TAG_COLORS[color];
  return (
    <span
      className={cn("inline-flex h-5 items-center rounded px-1.5 text-[12px] font-medium whitespace-nowrap", className)}
      style={{ color: c.color, background: c.background }}
    >
      {children}
    </span>
  );
}

/** MailCheap feature chip. */
export function Chip({ icon, children, className }: { icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full bg-card pr-2.5 pl-2 text-xs font-medium shadow-border [&_svg]:size-3.5",
        !icon && "pl-2.5",
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/** Optic keyboard hint. */
export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-grid h-[18px] min-w-[18px] place-items-center rounded bg-[var(--o-fill)] px-1 font-mono text-[11px] font-medium text-[var(--o-ink-2)] shadow-[inset_0_0_0_1px_var(--o-line-2)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

const AVATAR_COLORS = ["#3e63dd", "#30a46c", "#d6409f", "#12a594", "#f76a15", "#8e4ec6", "#e5484d", "#00749e"];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Deterministic initials avatar, colored by a hash of the name. */
export function Avatar({
  name,
  size = 24,
  square,
  className,
  style,
}: {
  name: string;
  size?: number;
  square?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const bg = AVATAR_COLORS[hashString(name) % AVATAR_COLORS.length];
  return (
    <span
      aria-hidden
      className={cn("inline-grid shrink-0 place-items-center font-semibold text-white select-none", square ? "rounded-[6px]" : "rounded-full", className)}
      style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.4)), background: bg, ...style }}
    >
      {initials(name)}
    </span>
  );
}

const FAVICON_COLORS = ["#0e1318", "#3e63dd", "#30a46c", "#d6409f", "#12a594", "#f76a15", "#8e4ec6", "#00749e", "#ad6200"];

/** Letter favicon for a domain (no network requests). */
export function Favicon({ domain, size = 16, className }: { domain: string; size?: number; className?: string }) {
  const clean = domain.replace(/^www\./, "");
  const bg = FAVICON_COLORS[hashString(clean) % FAVICON_COLORS.length];
  return (
    <span
      aria-hidden
      className={cn("inline-grid shrink-0 place-items-center rounded-[4px] font-semibold text-white uppercase select-none", className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.56), background: bg }}
    >
      {clean[0]}
    </span>
  );
}

/** Umami change pill. `invert` = lower is better (bounce rate, cost). */
export function Delta({ value, invert, suffix = "%", className }: { value: number; invert?: boolean; suffix?: string; className?: string }) {
  const up = value >= 0;
  const good = invert ? !up : up;
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium tabular-nums",
        good ? "bg-[#00a544]/10 text-[#00a544]" : "bg-[#e40014]/10 text-[#e40014]",
        className,
      )}
    >
      <svg viewBox="0 0 12 12" className={cn("size-[11px]", !up && "rotate-180")} aria-hidden>
        <path d="M6 10V2.5M2.5 6 6 2.5 9.5 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {Math.abs(value)}
      {suffix}
    </span>
  );
}

/** MRKT logo mark: ink square with a Newsreader "M". `light` = white square, black M. */
export function LogoMark({ size = 24, light, className }: { size?: number; light?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center font-display leading-none font-[560]",
        light ? "bg-white text-black" : "bg-foreground text-white",
        className,
      )}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.29), fontSize: Math.round(size * 0.62) }}
    >
      M
    </span>
  );
}

/** Logo mark + wordmark. */
export function Logo({ light, size = 24, className }: { light?: boolean; size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark size={size} light={light} />
      <span className={cn("text-[17px] font-semibold tracking-tight", light ? "text-white" : "text-foreground")}>MRKT</span>
    </span>
  );
}

/** Rich text with **bold** spans (used by timeline/activity mock strings). */
export function RichText({ text, boldClassName = "font-semibold" }: { text: string; boldClassName?: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <b key={i} className={boldClassName}>
            {part.slice(2, -2)}
          </b>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}
