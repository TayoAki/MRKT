"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useInView, useMediaQuery } from "./useInView";

/**
 * MailCheap bento tile shell (SITE_SPEC 6.5). Micro-demos attach under the `tile-hover:` variant;
 * on devices without hover the demo plays when the tile scrolls into view (`data-autoplay`).
 */
export function BentoTile({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const noHover = useMediaQuery("(hover: none)");
  const inView = useInView(ref, { threshold: 0.5 });
  return (
    <article
      ref={ref}
      data-autoplay={noHover && inView ? "playing" : undefined}
      className={cn(
        "group/tile relative flex flex-col overflow-hidden rounded-3xl bg-foreground/[0.035] ring-1 ring-foreground/[0.06]",
        className,
      )}
    >
      {children}
    </article>
  );
}
