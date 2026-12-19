import type { CSSProperties, ReactNode } from "react";
import { AddressBook, ArrowsSplit, Clock, Textbox } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

function FlowNode({ icon, kicker, title, live, i }: { icon: ReactNode; kicker: string; title: string; live?: boolean; i: number }) {
  return (
    <div
      className="relative flex w-full max-w-[300px] animate-pop items-center gap-3 rounded-2xl bg-white p-3 shadow-border"
      style={{ "--i": i, "--gap": "260ms" } as CSSProperties}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#f5f5f5] text-foreground/80">{icon}</span>
      <span className="min-w-0">
        <span className="block text-xs text-muted-foreground">{kicker}</span>
        <span className="block truncate text-sm font-medium">{title}</span>
      </span>
      {live && (
        <span className="absolute top-3 right-3 inline-flex size-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-[#00bb7f] opacity-70" />
          <span className="relative size-2 rounded-full bg-[#00bb7f]" />
        </span>
      )}
    </div>
  );
}

function Wire({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block h-4 w-px bg-foreground/20", className)} />;
}

/** Workflow scene: MailCheap automation canvas, form → CRM → wait → condition. */
export function AutomationScene() {
  return (
    <div
      className="flex flex-col items-center rounded-xl bg-[#f5f5f5]/60 px-4 pt-5 pb-8"
      style={{
        backgroundImage:
          "radial-gradient(circle at 1px 1px, color-mix(in oklab, var(--foreground) 12%, transparent) 1px, transparent 0)",
        backgroundSize: "18px 18px",
      }}
    >
      <FlowNode i={0} live icon={<Textbox size={16} />} kicker="When someone" title="Submits the demo form" />
      <Wire />
      <FlowNode i={1} icon={<AddressBook size={16} />} kicker="Add to CRM" title="Stage: New" />
      <Wire />
      <span
        className="inline-flex h-8 animate-pop items-center gap-1.5 rounded-full bg-white px-3 text-xs font-medium shadow-border"
        style={{ "--i": 2, "--gap": "260ms" } as CSSProperties}
      >
        <Clock size={14} /> Wait 2 days
      </span>
      <Wire />
      <FlowNode i={3} icon={<ArrowsSplit size={16} />} kicker="If they" title="Opened the welcome email" />
      <div className="relative h-6 w-full max-w-[220px]" aria-hidden>
        <span className="absolute top-0 left-1/2 h-3 w-px bg-foreground/20" />
        <span className="absolute top-3 right-0 left-0 h-px bg-foreground/20" />
        <span className="absolute top-3 left-0 h-3 w-px bg-foreground/20" />
        <span className="absolute top-3 right-0 h-3 w-px bg-foreground/20" />
        <span className="absolute top-[5px] left-[18%] rounded-full bg-white px-1.5 text-[10px] leading-4 text-muted-foreground shadow-border">
          Yes
        </span>
        <span className="absolute top-[5px] right-[18%] rounded-full bg-white px-1.5 text-[10px] leading-4 text-muted-foreground shadow-border">
          No
        </span>
      </div>
    </div>
  );
}
