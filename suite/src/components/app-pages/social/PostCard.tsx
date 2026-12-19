"use client";

import { ArrowsClockwise, ChartBar, Copy, Eye, Trash } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { METHODS, tagColor, type ChannelView, type PostView } from "./config";
import { ChannelAvatar, UNKNOWN_CHANNEL } from "./network";
import { clock } from "./dates";

/* Postiz `CalendarItem`, light translation (SITE_SPEC 7.12). */

/** A post placed on the calendar: `at` is its scheduled time as a wall date in the workspace zone. */
export type CalPost = PostView & { at: Date };

export type CardActions = {
  onOpen: (post: CalPost) => void;
  onDuplicate: (post: CalPost) => void;
  onStats: (post: CalPost) => void;
  onDelete: (post: CalPost) => void;
};

export function PostCard({
  post,
  channel = UNKNOWN_CHANNEL,
  now,
  actions,
  dragging,
  onDragStart,
  onDragEnd,
  compact,
}: {
  post: CalPost;
  channel?: ChannelView;
  /** Current wall time in the workspace zone. */
  now: Date;
  actions: CardActions;
  dragging?: boolean;
  onDragStart?: (post: CalPost) => void;
  onDragEnd?: () => void;
  compact?: boolean;
}) {
  const at = post.at;
  const past = at.getTime() < now.getTime();
  const color = tagColor(post.tag);
  const method = METHODS[post.method] ?? METHODS.web;
  const movable = post.state !== "published";

  const act = (fn: (p: CalPost) => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn(post);
  };

  return (
    <div
      draggable={movable}
      onDragStart={(e) => {
        if (!movable) return;
        e.dataTransfer.setData("text/plain", post.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart?.(post);
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "group/card @container/card relative flex w-full flex-col rounded-[10px] text-left transition-opacity duration-150",
        post.state === "published" && "ring-2 ring-[#30a46c]",
        post.state === "error" && "ring-2 ring-[#e5484d]",
        movable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        dragging && "opacity-30",
      )}
    >
      {post.state === "published" && (
        <span aria-label="Published" className="absolute -top-1.5 -left-1.5 z-[16] grid size-4 place-items-center rounded-full bg-[#30a46c] text-white">
          <svg viewBox="0 0 12 12" className="size-2.5" aria-hidden>
            <path d="M2.5 6.2 5 8.6l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      )}
      {post.state === "error" && (
        <span
          title={post.error ?? undefined}
          aria-label={`Failed: ${post.error ?? "publishing failed"}`}
          className="absolute -top-1.5 -left-1.5 z-[16] grid size-4 place-items-center rounded-full bg-[#e5484d] text-[10px] font-bold text-white"
        >
          !
        </span>
      )}

      {/* Header strip: tag name; on hover, inline actions. */}
      <div
        className={cn(
          "flex items-center justify-center rounded-t-[10px] px-2 font-medium text-white",
          compact ? "h-5 text-[10.5px]" : "h-6 text-[11px]",
        )}
        style={{ background: color }}
      >
        <span className="truncate group-hover/card:hidden">{post.tag ?? "\u00a0"}</span>
        <span className="hidden items-center gap-2 text-[10.5px] group-hover/card:flex">
          <button type="button" onClick={act(actions.onDuplicate)} title="Duplicate" className="flex items-center gap-0.5 hover:underline">
            <Copy size={11} weight="bold" />
            {!compact && <span className="@max-[200px]/card:hidden">Duplicate</span>}
          </button>
          <button type="button" onClick={act(actions.onOpen)} title="Preview" className="flex items-center gap-0.5 hover:underline">
            <Eye size={11} weight="bold" />
            {!compact && <span className="@max-[200px]/card:hidden">Preview</span>}
          </button>
          {post.state === "published" && (
            <button type="button" onClick={act(actions.onStats)} title="Stats" className="flex items-center gap-0.5 hover:underline">
              <ChartBar size={11} weight="bold" />
              {!compact && <span className="@max-[200px]/card:hidden">Stats</span>}
            </button>
          )}
          <button type="button" onClick={act(actions.onDelete)} title="Delete" className="flex items-center gap-0.5 text-[#ffb3b3] hover:underline">
            <Trash size={11} weight="bold" />
            {!compact && <span className="@max-[200px]/card:hidden">Delete</span>}
          </button>
        </span>
      </div>

      {/* Body */}
      <button
        type="button"
        onClick={() => actions.onOpen(post)}
        className={cn(
          "flex w-full items-start gap-1.5 rounded-b-[10px] bg-[var(--o-canvas)] text-left text-[var(--o-ink)]",
          compact ? "p-1.5 text-[12px]" : "p-2 text-[13px]",
          past && "grayscale",
        )}
      >
        <ChannelAvatar channel={channel} size={20} radius={6} badge={12} className="mt-px" />
        <span className="min-w-0 flex-1 leading-[18px]">
          <span className="line-clamp-1 break-words">
            {post.state === "draft" && <span className="text-[var(--o-ink-3)]">Draft: </span>}
            {post.text}
          </span>
          <span className="flex items-center gap-1 text-xs leading-4 text-[var(--o-ink-3)] tabular-nums">
            {clock(at)}
            {post.repeat && <ArrowsClockwise size={10} weight="bold" aria-label={`Repeats every ${post.repeat}`} />}
            {post.state === "queue" && post.error && (
              <span title={post.error} className="truncate text-[#a65706]">
                · retrying
              </span>
            )}
          </span>
        </span>
      </button>

      <span
        className="absolute -right-1 -bottom-1 z-10 rounded-full px-1 text-[8px] leading-3 font-bold text-white uppercase shadow-[0_0_0_2px_white]"
        style={{ background: method.color }}
        title={`Created via ${method.label}`}
      >
        {method.label}
      </span>
    </div>
  );
}
