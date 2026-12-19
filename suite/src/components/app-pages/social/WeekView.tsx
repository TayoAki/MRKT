"use client";

import { Plus } from "@phosphor-icons/react";
import { Fragment, useState } from "react";
import { cn } from "@/lib/cn";
import { MONTHS } from "@/lib/format";
import type { ChannelView } from "./config";
import { PostCard, type CalPost, type CardActions } from "./PostCard";
import { clock, DEFAULT_HOURS, isPastSlot, sameDay, wallDate, WEEKDAYS_LONG, weekdayIndex } from "./dates";

/* Postiz week (and day) grid, light: SITE_SPEC 7.12. All dates are wall dates in the workspace zone. */

export type DragApi = {
  draggingId: string | null;
  onDragStart: (post: CalPost) => void;
  onDragEnd: () => void;
  /** Drop the dragged post into a slot. `hour` null = keep the post's time of day (month view). */
  onDrop: (postId: string, day: Date, hour: number | null) => void;
};

export function WeekView({
  days,
  posts,
  channels,
  now,
  actions,
  drag,
  onSlot,
}: {
  days: Date[];
  posts: CalPost[];
  channels: Map<string, ChannelView>;
  /** Current wall time in the workspace zone. */
  now: Date;
  actions: CardActions;
  drag: DragApi;
  onSlot: (at: Date) => void;
}) {
  const [over, setOver] = useState<string | null>(null);
  const showsToday = days.some((d) => sameDay(d, now));
  const single = days.length === 1;
  const nowPct = `${(now.getUTCMinutes() / 60) * 100}%`;

  // 7:00–21:00 by default, widened to fit posts scheduled outside those hours.
  const inView = posts.filter((p) => days.some((d) => sameDay(p.at, d)));
  const hourList = inView.map((p) => p.at.getUTCHours());
  const first = Math.min(DEFAULT_HOURS.first, ...hourList);
  const last = Math.max(DEFAULT_HOURS.last, ...hourList);
  const HOURS = Array.from({ length: last - first + 1 }, (_, i) => first + i);

  const postsAt = (day: Date, hour: number) => inView.filter((p) => sameDay(p.at, day) && p.at.getUTCHours() === hour);

  return (
    <div className="min-h-0 flex-1 overflow-auto p-4">
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: single ? "72px minmax(0,1fr)" : "72px repeat(7, minmax(88px, 1fr))" }}
      >
        {/* Sticky header row: a white backdrop masks the grid scrolling under the gaps. */}
        <div aria-hidden className="sticky top-0 z-10 h-[62px] bg-white shadow-[0_4px_0_white]" style={{ gridRow: 1, gridColumn: "1 / -1" }} />
        <div className="sticky top-0 z-20" style={{ gridRow: 1, gridColumn: 1 }} />
        {days.map((d, i) => {
          const today = sameDay(d, now);
          return (
            <div
              key={d.toISOString()}
              className="sticky top-0 z-20 flex h-[62px] flex-col items-center justify-center rounded-[8px] bg-[var(--o-canvas)]"
              style={{ gridRow: 1, gridColumn: i + 2 }}
            >
              <span className={cn("text-[14px] font-medium", today ? "text-[#d6409f]" : "text-[var(--o-ink-2)]")}>{WEEKDAYS_LONG[weekdayIndex(d)]}</span>
              <span className={cn("flex items-center gap-1.5 text-[14px] font-semibold tabular-nums", today && "text-[#d6409f]")}>
                {today && <i className="size-1.5 rounded-full bg-[#d6409f]" />}
                {MONTHS[d.getUTCMonth()]} {d.getUTCDate()}
              </span>
            </div>
          );
        })}

        {HOURS.map((h, r) => {
          const nowRow = showsToday && h === now.getUTCHours();
          return (
            <Fragment key={h}>
              <div className="relative pt-1 text-[13px] text-[var(--o-ink-3)] tabular-nums" style={{ gridRow: r + 2, gridColumn: 1 }}>
                {nowRow ? (
                  <span
                    className="absolute top-[var(--now)] left-0 z-[16] -translate-y-1/2 rounded-[6px] bg-[#d6409f] px-1.5 text-[12px] leading-5 font-medium text-white"
                    style={{ "--now": nowPct } as React.CSSProperties}
                  >
                    {clock(now)}
                  </span>
                ) : (
                  `${h}:00`
                )}
              </div>
              {days.map((d, c) => {
                const key = `${d.toISOString()}-${h}`;
                const items = postsAt(d, h);
                const past = isPastSlot(d, h, now);
                const isOver = over === key;
                const today = sameDay(d, now);
                return (
                  <div
                    key={key}
                    style={{ gridRow: r + 2, gridColumn: c + 2 }}
                    onDragOver={(e) => {
                      if (past || !drag.draggingId) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                      if (over !== key) setOver(key);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver((o) => (o === key ? null : o));
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setOver(null);
                      const id = e.dataTransfer.getData("text/plain") || drag.draggingId;
                      if (id && !past) drag.onDrop(id, d, h);
                    }}
                    className={cn(
                      "group/cell relative min-h-[72px] rounded-[8px] border p-1 transition-colors duration-100",
                      single ? "grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] content-start gap-1.5" : "space-y-1.5",
                      isOver ? "border-[#8e4ec6] bg-[#f7edfd]" : "border-[var(--o-line)]",
                      past && !isOver && "past-stripes",
                    )}
                  >
                    {items.map((p) => (
                      <PostCard
                        key={p.id}
                        post={p}
                        channel={channels.get(p.channelId)}
                        now={now}
                        actions={actions}
                        dragging={drag.draggingId === p.id}
                        onDragStart={drag.onDragStart}
                        onDragEnd={() => {
                          setOver(null);
                          drag.onDragEnd();
                        }}
                      />
                    ))}
                    {items.length === 0 && past && (
                      <span className="absolute inset-0 grid place-items-center text-xs text-[var(--o-ink-3)] opacity-0 transition-opacity duration-150 hover:opacity-100">
                        Date passed
                      </span>
                    )}
                    {items.length === 0 && !past && !drag.draggingId && (
                      <button
                        type="button"
                        aria-label={`Create a post on ${WEEKDAYS_LONG[weekdayIndex(d)]} at ${h}:00`}
                        onClick={() => onSlot(wallDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h))}
                        className="absolute inset-0 m-auto grid size-8 place-items-center rounded-[8px] bg-[#171717] text-white opacity-0 transition-[opacity,scale] duration-150 group-hover/cell:opacity-100 focus-visible:opacity-100 active:scale-95"
                      >
                        <Plus size={16} weight="bold" />
                      </button>
                    )}
                    {nowRow &&
                      (today ? (
                        <span
                          aria-hidden
                          className="pointer-events-none absolute -inset-x-px top-[var(--now)] z-[15] h-[3px] -translate-y-1/2 bg-[#d6409f] before:absolute before:top-1/2 before:left-0 before:h-3 before:w-[3px] before:-translate-y-1/2 before:rounded-full before:bg-[#d6409f]"
                          style={{ "--now": nowPct } as React.CSSProperties}
                        />
                      ) : (
                        <span
                          aria-hidden
                          className="pointer-events-none absolute -inset-x-px top-[var(--now)] z-[15] h-px bg-[#d6409f]/40"
                          style={{ "--now": nowPct } as React.CSSProperties}
                        />
                      ))}
                  </div>
                );
              })}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
