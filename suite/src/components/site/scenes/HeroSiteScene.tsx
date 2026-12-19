import type { CSSProperties } from "react";
import { CaretLeft, CheckCircle, Plus, SidebarSimple } from "@phosphor-icons/react/dist/ssr";

/** Hero demo, Website tab: a calm Ghost-style editor; the post publishes after 2s. */
export function HeroSiteScene() {
  return (
    <div className="relative flex h-full flex-col">
      <div className="flex items-center gap-3 text-[13px]">
        <span className="inline-flex items-center gap-1 font-medium">
          <CaretLeft size={13} weight="bold" /> Posts
        </span>
        <span className="text-muted-foreground max-sm:hidden">Draft · Saved</span>
        <div className="ml-auto flex items-center gap-3">
          <span className="font-medium text-muted-foreground max-sm:hidden">Preview</span>
          <span
            className="inline-flex h-7 animate-press items-center rounded-full bg-[#15171a] px-3.5 text-[12px] font-semibold text-white"
            style={{ "--delay": "1700ms" } as CSSProperties}
          >
            Publish
          </span>
          <SidebarSimple size={16} className="text-muted-foreground max-sm:hidden" />
        </div>
      </div>

      <div className="mx-auto mt-8 w-full max-w-[540px] sm:mt-10">
        <p className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
          <Plus size={13} weight="bold" /> Add feature image
        </p>
        <h3 className="mt-5 text-[26px] leading-[1.15] font-bold tracking-[-0.02em] text-[#15171a] sm:text-[32px]">
          How we replaced six tools with one
        </h3>
        <p className="mt-3 text-[15px] leading-6 text-muted-foreground">
          Six tabs, six bills and six copies of every contact. Here is what we did instead.
        </p>
        <p className="mt-5 font-serif text-[15px] leading-7 text-[#15171a]/85 sm:text-[16px]">
          For three years we ran our marketing on six separate tools. Each one was good at its job, and none of them
          knew what the others had done. A reader who opened our newsletter, clicked a post and booked a demo showed up
          as three different people. So we put everything on one record.
        </p>
      </div>

      <div
        className="absolute right-0 bottom-0 flex animate-pop items-center gap-2 rounded-lg bg-foreground px-3 py-2 text-xs text-background shadow-lg"
        style={{ "--i": 1, "--gap": "2000ms" } as CSSProperties}
      >
        <CheckCircle size={14} weight="fill" className="text-[#00bb7f]" />
        Published to site and newsletter
      </div>
    </div>
  );
}
