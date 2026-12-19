import type { CSSProperties } from "react";
import { CaretLeft, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import { TypedLine } from "./EmailTile";

/** Bento Website visual: the title types in, "Publish" is pressed, the post goes live. */
export function WebsiteTile() {
  return (
    <div className="w-full rounded-xl bg-card p-4 text-[13px] shadow-border">
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground">
          <CaretLeft size={12} weight="bold" /> Posts
        </span>
        <span
          className="ml-auto inline-flex items-center gap-1 text-[12px] font-medium text-[#009767] tile-hover:animate-pop"
          style={{ "--i": 1, "--gap": "1250ms" } as CSSProperties}
        >
          <CheckCircle size={14} weight="fill" /> Live
        </span>
        <span
          className="inline-flex h-7 items-center rounded-full bg-[#15171a] px-3 text-[12px] font-semibold text-white tile-hover:animate-press"
          style={{ "--delay": "900ms" } as CSSProperties}
        >
          Publish
        </span>
      </div>
      <div className="relative mt-5 text-[20px] leading-7 font-bold tracking-[-0.02em] text-[#15171a]">
        <span
          aria-hidden
          className="absolute inset-0 text-foreground/25 opacity-0 tile-hover:animate-[site-hold_300ms_linear]"
        >
          Post title
        </span>
        <TypedLine text="Field notes: spring" delay="300ms" />
      </div>
      <div className="mt-3 space-y-2" aria-hidden>
        <div className="h-2 rounded-full bg-muted" />
        <div className="h-2 w-[92%] rounded-full bg-muted" />
        <div className="h-2 w-[58%] rounded-full bg-muted" />
      </div>
    </div>
  );
}
