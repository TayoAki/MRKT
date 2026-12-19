import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** SITE_SPEC 5.1 — MailCheap button base with paper + desk variants. */
export type ButtonVariant =
  | "primary"
  | "outline"
  | "secondary"
  | "ghost"
  | "night"
  | "signal"
  | "raised"
  | "ink"
  | "quiet";
export type ButtonSize = "xs" | "sm" | "md" | "lg" | "app" | "icon";

const BASE =
  "group inline-flex items-center justify-center gap-2 rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96] disabled:opacity-50 disabled:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/80",
  outline: "border-border bg-background hover:bg-muted",
  secondary: "bg-muted hover:bg-[#ebebeb]",
  ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
  night: "bg-[#e5e5e5] text-[#171717] hover:bg-white",
  signal: "bg-signal text-black hover:bg-[#c4f000]",
  raised: "bg-[var(--o-raised)] text-[var(--o-ink)] shadow-[var(--sh-o-raised)] hover:bg-white",
  ink: "bg-[#171717] text-white hover:bg-[#171717]/85",
  quiet: "text-[var(--o-ink-2)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]",
};

const SIZES: Record<ButtonSize, string> = {
  xs: "h-6 px-2 text-xs rounded-md",
  sm: "h-7 px-2.5 text-[0.8rem] rounded-[8px]",
  md: "h-9 px-3",
  lg: "h-11 px-5 text-[15px]",
  app: "h-8 px-3 text-[13px] rounded-[9px]",
  icon: "size-8 p-0 rounded-[9px]",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children?: ReactNode;
};

type AsButton = CommonProps & Omit<ComponentPropsWithoutRef<"button">, "className" | "children"> & { href?: undefined };
type AsLink = CommonProps & Omit<ComponentPropsWithoutRef<typeof Link>, "className" | "children"> & { href: string };

/** Renders a `next/link` when given `href`, otherwise a `<button>`. */
export function Button(props: AsButton | AsLink) {
  const { variant = "primary", size = "md", className, children, ...rest } = props;
  const classes = buttonClasses(variant, size, className);
  if (typeof rest.href === "string") {
    return (
      <Link {...(rest as Omit<AsLink, keyof CommonProps>)} className={classes}>
        {children}
      </Link>
    );
  }
  const buttonProps = rest as Omit<AsButton, keyof CommonProps>;
  return (
    <button type="button" {...buttonProps} className={classes}>
      {children}
    </button>
  );
}

/** Trailing arrow that nudges on hover (requires the parent `group`). */
export function ArrowNudge({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className={cn("size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5", className)}
    >
      <path d="M3 8h9.5M8.5 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
