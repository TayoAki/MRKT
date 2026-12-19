import type { CSSProperties, ReactNode } from "react";
import { CursorClick, Image as ImageIcon, TextHOne } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

const LINE = "What we shipped this week. /";

const MENU: Array<{ label: string; icon: ReactNode }> = [
  { label: "Heading", icon: <TextHOne size={12} /> },
  { label: "Image", icon: <ImageIcon size={12} /> },
  { label: "Button", icon: <CursorClick size={12} /> },
];

/** Typed text with a caret that travels with the reveal (both use `--steps`). */
export function TypedLine({ text, delay = "0ms", className }: { text: string; delay?: string; className?: string }) {
  return (
    <span
      className={cn("relative inline-block whitespace-nowrap", className)}
      style={{ "--steps": text.length, "--delay": delay } as CSSProperties}
    >
      <span className="block tile-hover:animate-type">{text}</span>
      <span
        aria-hidden
        className="absolute top-[0.2em] bottom-[0.2em] left-full ml-px w-px animate-[site-blink_1.1s_step-end_infinite] bg-foreground tile-hover:animate-[site-caret_calc(var(--steps)*24ms)_steps(var(--steps))_var(--delay)_both,site-blink_1.1s_step-end_infinite]"
      />
    </span>
  );
}

/** Bento Email visual: a line types out, then the slash menu pops. */
export function EmailTile() {
  return (
    <div className="w-full rounded-xl bg-card text-[13px] shadow-border">
      <div className="flex h-10 items-center gap-3 border-b border-border/60 px-4">
        <span className="text-muted-foreground">Subject</span>
        <span className="truncate font-medium">Spring launch</span>
      </div>
      <div className="px-4 pt-4 pb-5">
        <p className="text-[15px] font-semibold tracking-tight">Six tools, one record</p>
        <p className="mt-1.5 leading-6 text-foreground/80">
          <TypedLine text={LINE} />
        </p>
        <div
          className="mt-2 w-40 rounded-xl border border-border/70 bg-card p-1 shadow-lg tile-hover:animate-pop"
          style={{ "--i": 1, "--gap": "700ms" } as CSSProperties}
        >
          {MENU.map((m, i) => (
            <div key={m.label} className={cn("flex h-7 items-center gap-2 rounded-lg px-1.5", i === 0 && "bg-muted")}>
              <span className="grid size-5 place-items-center rounded-md border border-border bg-card">{m.icon}</span>
              {m.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
