import type { CSSProperties } from "react";
import type { Icon } from "@phosphor-icons/react";
import {
  CaretLeft,
  CaretRight,
  Check,
  InstagramLogo,
  LinkedinLogo,
  MastodonLogo,
  Plus,
  ThreadsLogo,
  XLogo,
} from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { LogoMark } from "@/components/ui/parts";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const SLOTS = ["9:00", "12:00", "15:00"];
const PURPLE = "#8e4ec6";
const PINK = "#d6409f";

type Post = { day: number; slot: number; net: Icon; text: string; tag: string; color: string; time: string };

const POSTS: Post[] = [
  { day: 0, slot: 0, net: LinkedinLogo, text: "Six tools, one record: why we built MRKT", tag: "Launch", color: PURPLE, time: "9:00 AM" },
  { day: 0, slot: 2, net: XLogo, text: "We replaced six tabs with one app. A thread.", tag: "Launch", color: PURPLE, time: "3:30 PM" },
  { day: 1, slot: 1, net: InstagramLogo, text: "Behind the scenes of the spring launch", tag: "Brand", color: PINK, time: "12:15 PM" },
  { day: 2, slot: 0, net: ThreadsLogo, text: "What one record per customer changes", tag: "Launch", color: PURPLE, time: "9:00 AM" },
  { day: 3, slot: 1, net: LinkedinLogo, text: "Webinar: owning your marketing data", tag: "Webinar", color: PINK, time: "12:00 PM" },
  { day: 4, slot: 0, net: XLogo, text: "Field notes: what we shipped this week", tag: "Blog", color: PURPLE, time: "9:00 AM" },
  { day: 4, slot: 2, net: MastodonLogo, text: "Self-host MRKT with one command", tag: "Launch", color: PURPLE, time: "3:00 PM" },
];

/** A cell is in the past before Wednesday 11:20 (the now-line). */
const isPast = (day: number, slot: number) => day < 2 || (day === 2 && slot === 0);

/** Hero demo, Social tab: a light Postiz week where posts drop into their slots one by one. */
export function HeroSocialScene() {
  return (
    <div className="flex h-full flex-col text-[12px] text-[var(--o-ink)]">
      <div className="flex items-center gap-2">
        <span className="inline-flex gap-0.5 text-[var(--o-ink-3)]">
          <CaretLeft size={14} />
          <CaretRight size={14} />
        </span>
        <span className="text-[15px] font-semibold tracking-tight">This week</span>
        <span className="inline-flex rounded-[9px] bg-[var(--o-well)] p-[3px] text-[12px] font-medium max-sm:hidden">
          <span className="rounded-[6px] px-2.5 py-0.5 text-[var(--o-ink-2)]">Day</span>
          <span className="rounded-[6px] bg-white px-2.5 py-0.5 shadow-[0_1px_2px_rgba(22,40,58,.12),inset_0_0_0_1px_rgba(20,36,52,.08)]">
            Week
          </span>
          <span className="rounded-[6px] px-2.5 py-0.5 text-[var(--o-ink-2)]">Month</span>
        </span>
        <span className="ml-auto inline-flex h-7 items-center gap-1 rounded-md bg-[#8e4ec6] px-2.5 font-medium text-white">
          <Plus size={12} weight="bold" /> Create post
        </span>
      </div>

      <div className="mt-4 grid flex-1 grid-cols-[34px_repeat(5,minmax(0,1fr))] grid-rows-[28px_repeat(3,minmax(0,1fr))] overflow-hidden rounded-[10px] bg-white shadow-[var(--sh-o-panel)] sm:grid-cols-[44px_repeat(5,minmax(0,1fr))]">
        <span />
        {DAYS.map((d, i) => (
          <span
            key={d}
            className={cn(
              "flex items-center justify-center border-l border-[var(--o-line)] font-medium text-[var(--o-ink-2)]",
              i === 2 && "text-[#8e4ec6]",
            )}
          >
            {d}
          </span>
        ))}
        {SLOTS.map((slot, s) => (
          <div key={slot} className="contents">
            <span className="border-t border-[var(--o-line)] pt-1.5 pr-1.5 text-right text-[10.5px] text-[var(--o-ink-3)] tabular-nums">
              {slot}
            </span>
            {DAYS.map((d, day) => (
              <div
                key={d}
                className={cn(
                  "relative min-w-0 border-t border-l border-[var(--o-line)] p-1",
                  isPast(day, s) && "past-stripes",
                )}
              >
                {POSTS.filter((p) => p.day === day && p.slot === s).map((p) => {
                  const order = POSTS.indexOf(p);
                  const Net = p.net;
                  return (
                    <div
                      key={p.text}
                      className={cn(
                        "relative animate-pop overflow-hidden rounded-[8px] bg-white shadow-[0_0_0_1px_rgba(20,36,52,.1),0_2px_6px_-2px_rgba(22,40,58,.12)]",
                        isPast(day, s) && "ring-2 ring-[#30a46c]",
                      )}
                      style={{ "--i": order + 1, "--gap": "150ms" } as CSSProperties}
                    >
                      <div
                        className="flex h-[18px] items-center gap-1 px-1.5 text-[10px] font-medium text-white"
                        style={{ background: p.color }}
                      >
                        <span className="truncate">{p.tag}</span>
                        {isPast(day, s) && (
                          <span className="ml-auto grid size-3 shrink-0 place-items-center rounded-full bg-[#30a46c] text-white ring-1 ring-white/70">
                            <Check size={8} weight="bold" />
                          </span>
                        )}
                      </div>
                      <div className="p-1.5">
                        <div className="flex items-center gap-1">
                          <LogoMark size={16} />
                          <Net size={12} weight="fill" className="shrink-0 text-[var(--o-ink-2)]" />
                          <span className="ml-auto truncate text-[10px] text-[var(--o-ink-3)] max-lg:hidden">{p.time}</span>
                        </div>
                        <p className="mt-1 truncate text-[11px] leading-4">{p.text}</p>
                      </div>
                    </div>
                  );
                })}
                {day === 2 && s === 0 && (
                  <span aria-hidden className="absolute inset-x-0 top-[78%] z-10 h-0.5 bg-gradient-to-r from-[#d6409f] to-[#8e4ec6]">
                    <span className="absolute -top-[3px] -left-1 size-2 rounded-full bg-[#d6409f]" />
                  </span>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
