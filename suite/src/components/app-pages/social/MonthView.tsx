"use client";

import { Plus } from "@phosphor-icons/react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import type { ChannelView } from "./config";
import { PostCard, type CalPost, type CardActions } from "./PostCard";
import type { DragApi } from "./WeekView";
import { isPastDay, monthGrid, sameDay, shortDay, wallDate, WEEKDAYS_LONG, WEEKDAYS_SHORT } from "./dates";

/* Postiz month view, light: 7 columns, a 62px header row and 6 Monday-first weeks (SITE_SPEC 7.12). */

const MAX_VISIBLE = 3;

export function MonthView({
  month,
  posts,
  channels,
  now,
  actions,
  drag,
  onSlot,
  onShowDay,
}: {
  month: Date;
  posts: CalPost[];
  channels: Map<string, ChannelView>;
  /** Current wall time in the workspace zone. */
  now: Date;
  actions: CardActions;
  drag: DragApi;
  onSlot: (at: Date) => void;
  onShowDay: (day: Date) => void;
}) {
  const [over, setOver] = useState<string | null>(null);
  const days = monthGrid(month);

  return (
    <div className="min-h-0 flex-1 overflow-auto p-4">
      <div className="grid min-w-[840px] grid-cols-7 grid-rows-[62px] gap-1">
        {WEEKDAYS_LONG.map((name, i) => (
          <div key={name} className="sticky top-0 z-20 grid h-[62px] place-items-center rounded-[8px] bg-[var(--o-canvas)] text-[14px] font-medium text-[var(--o-ink-2)]">
            <span className="hidden xl:inline">{name}</span>
            <span className="xl:hidden">{WEEKDAYS_SHORT[i]}</span>
          </div>
        ))}
        {days.map((d) => {
          const key = d.toISOString();
          const inMonth = d.getUTCMonth() === month.getUTCMonth();
          const past = isPastDay(d, now);
          const today = sameDay(d, now);
          const items = posts.filter((p) => sameDay(p.at, d));
          const isOver = over === key;
          return (
            <div
              key={key}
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
                if (id && !past) drag.onDrop(id, d, null);
              }}
              className={cn(
                "group/cell relative flex min-h-[132px] flex-col gap-1.5 rounded-[8px] border p-1.5 transition-colors duration-100",
                isOver ? "border-[#8e4ec6] bg-[#f7edfd]" : "border-[var(--o-line)]",
                past && !isOver && "past-stripes",
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "grid h-6 min-w-6 place-items-center rounded-[6px] px-1 text-[12px] font-semibold tabular-nums",
                    today ? "bg-[#d6409f] text-white" : inMonth ? "text-[var(--o-ink)]" : "text-[var(--o-ink-4)]",
                  )}
                >
                  {d.getUTCDate()}
                </span>
                {!past && !drag.draggingId && (
                  <button
                    type="button"
                    aria-label={`Create a post on ${shortDay(d)}`}
                    onClick={() => onSlot(wallDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), sameDay(d, now) ? Math.min(23, now.getUTCHours() + 1) : 9))}
                    className="grid size-6 place-items-center rounded-[6px] bg-[#171717] text-white opacity-0 transition-opacity duration-150 group-hover/cell:opacity-100 focus-visible:opacity-100"
                  >
                    <Plus size={12} weight="bold" />
                  </button>
                )}
              </div>
              <div className="space-y-1.5 px-0.5">
                {items.slice(0, MAX_VISIBLE).map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    channel={channels.get(p.channelId)}
                    now={now}
                    compact
                    actions={actions}
                    dragging={drag.draggingId === p.id}
                    onDragStart={drag.onDragStart}
                    onDragEnd={() => {
                      setOver(null);
                      drag.onDragEnd();
                    }}
                  />
                ))}
              </div>
              {items.length > MAX_VISIBLE && (
                <button
                  type="button"
                  onClick={() => onShowDay(d)}
                  className="mt-auto h-6 rounded-[6px] text-left text-xs font-medium text-[var(--o-ink-2)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
                >
                  + Show more ({items.length - MAX_VISIBLE})
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
