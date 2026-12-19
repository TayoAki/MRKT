"use client";

import { CaretLeft, CaretRight, Plus } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useOptimistic, useState, useSyncExternalStore, useTransition } from "react";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/app/Toast";
import {
  deleteChannelAction,
  deletePostAction,
  duplicatePostAction,
  reschedulePostAction,
  setChannelDisabledAction,
} from "@/app/app/social/actions";
import { NETWORKS, type CalendarView, type ChannelView, type PostView } from "./config";
import { ChannelsPanel, type ChannelMenuApi } from "./ChannelsPanel";
import { AiDraftDialog, ConfirmDialog, ConnectDialog, RenameDialog, StatsDialog } from "./ChannelDialogs";
import { Composer, type ComposerInit, type ComposerSaved } from "./Composer";
import { MonthView } from "./MonthView";
import { ChannelAvatar } from "./network";
import type { CalPost, CardActions } from "./PostCard";
import { WeekView, type DragApi } from "./WeekView";
import {
  addDays,
  clock,
  dayKeyOf,
  dayLabel,
  fromWall,
  monthLabel,
  nextSlot,
  parseDayKey,
  startOfDay,
  startOfWeek,
  stepCursor,
  toWall,
  visibleRange,
  wallDate,
  weekdayIndex,
  WEEKDAYS_SHORT,
  weekLabel,
} from "./dates";

/* SITE_SPEC 7.12 — Postiz calendar + composer, translated to MRKT's light desk. Data comes from the
 * page (social_posts for the visible range, channels); every change goes through Server Actions. */

type Dialog =
  | { kind: "connect"; reconnect?: ChannelView }
  | { kind: "rename"; channel: ChannelView }
  | { kind: "deleteChannel"; channel: ChannelView }
  | { kind: "stats"; post: PostView }
  | { kind: "ai" };

type OptimisticOp = { type: "move"; id: string; scheduledAt: Date } | { type: "remove"; id: string };

/* "Hide in calendar" is a per-browser view preference kept in localStorage. */
const HIDDEN_KEY = "mrkt.social.hidden";
const hiddenListeners = new Set<() => void>();
function subscribeHidden(cb: () => void) {
  hiddenListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    hiddenListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function readHidden(): string {
  try {
    return localStorage.getItem(HIDDEN_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}
function useHiddenChannels(): [Set<string>, (id: string) => void] {
  const raw = useSyncExternalStore(subscribeHidden, readHidden, () => "[]");
  const hidden = useMemo(() => {
    try {
      const v = JSON.parse(raw) as unknown;
      return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    } catch {
      return new Set<string>();
    }
  }, [raw]);
  const toggle = (id: string) => {
    const s = new Set(hidden);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    try {
      localStorage.setItem(HIDDEN_KEY, JSON.stringify([...s]));
    } catch {
      /* private mode: preference is not kept */
    }
    hiddenListeners.forEach((l) => l());
  };
  return [hidden, toggle];
}

export function SocialCalendar({
  view,
  date,
  timezone,
  serverNow,
  channels,
  posts,
  compose,
  siteDomain,
}: {
  view: CalendarView;
  /** Cursor day, "YYYY-MM-DD" in the workspace zone. */
  date: string;
  timezone: string;
  /** Request time, so the first render matches the server; the client clock takes over after mount. */
  serverNow: Date;
  channels: ChannelView[];
  posts: PostView[];
  compose: boolean;
  siteDomain: string;
}) {
  const { toast } = useToast();
  const router = useRouter();
  const [navPending, startNav] = useTransition();
  const [, startAction] = useTransition();
  const [now, setNow] = useState<Date>(serverNow);
  const [hidden, toggleHidden] = useHiddenChannels();
  const [composer, setComposer] = useState<ComposerInit | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const [deleting, startDelete] = useTransition();

  // Real clock: the first render uses the request time (no hydration mismatch); right after mount
  // the browser clock takes over and ticks every 30 s.
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);

  const nowWall = toWall(now, timezone);
  const cursor = parseDayKey(date) ?? startOfDay(nowWall);
  const weekStart = startOfWeek(cursor);
  const channelMap = useMemo(() => new Map(channels.map((c) => [c.id, c])), [channels]);
  const groups = useMemo(() => [...new Set(channels.map((c) => c.group).filter((g): g is string => !!g))], [channels]);

  const [optimistic, applyOptimistic] = useOptimistic(posts, (state: PostView[], op: OptimisticOp) =>
    op.type === "remove" ? state.filter((p) => p.id !== op.id) : state.map((p) => (p.id === op.id ? { ...p, scheduledAt: op.scheduledAt } : p)),
  );

  const calPosts: CalPost[] = useMemo(
    () =>
      optimistic
        .filter((p) => !hidden.has(p.channelId))
        .map((p) => ({ ...p, at: toWall(p.scheduledAt, timezone) }))
        .sort((a, b) => a.at.getTime() - b.at.getTime()),
    [optimistic, hidden, timezone],
  );

  // While a queued post is due (just posted, or its time came), refresh until the job has run.
  const dueSoon = optimistic.some((p) => p.state === "queue" && p.scheduledAt.getTime() <= now.getTime() + 5_000 && p.scheduledAt.getTime() > now.getTime() - 15 * 60_000);
  useEffect(() => {
    if (!dueSoon) return;
    const t = setTimeout(() => router.refresh(), 4_000);
    return () => clearTimeout(t);
  }, [dueSoon, posts, router]);

  const href = (v: CalendarView, c: Date) => `/app/social?view=${v}&date=${dayKeyOf(c)}`;
  const go = (v: CalendarView, c: Date) => startNav(() => router.push(href(v, c), { scroll: false }));

  /* ---------------- composer ---------------- */

  const okChannels = channels.filter((c) => c.status === "ok");
  const createInit = (at?: Date, text = ""): ComposerInit => {
    let start = at ?? nextSlot(nowWall);
    // A slot in the current hour starts a few minutes from now instead of in the past.
    if (start.getTime() < nowWall.getTime()) {
      const n = new Date(nowWall.getTime() + 5 * 60_000);
      start = wallDate(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate(), n.getUTCHours(), Math.ceil(n.getUTCMinutes() / 5) * 5);
    }
    return { mode: "create", at: start, channelIds: okChannels.length === 1 ? [okChannels[0].id] : [], text, tag: null };
  };
  const openCreate = (at?: Date, text = "") => setComposer((c) => c ?? createInit(at, text));

  // `?compose=1` (command menu, links) opens the composer; adjust state when the param turns on.
  const [composeSeen, setComposeSeen] = useState(false);
  if (compose !== composeSeen) {
    setComposeSeen(compose);
    if (compose && !composer) setComposer(createInit());
  }

  const closeComposer = () => {
    setComposer(null);
    if (compose) router.replace(href(view, cursor), { scroll: false });
  };

  const onSaved = (r: ComposerSaved) => {
    setComposer(null);
    toast(r.message);
    const range = visibleRange(view, cursor);
    const inView = r.at.getTime() >= range.from.getTime() && r.at.getTime() < range.to.getTime();
    if (!inView || compose) go(view, startOfDay(r.at));
  };

  /* ---------------- cards ---------------- */

  const actions: CardActions = {
    onOpen: (p) =>
      setComposer({
        mode: "edit",
        postId: p.id,
        at: p.at,
        channelIds: [p.channelId],
        text: p.text,
        tag: p.tag,
        state: p.state,
        method: p.method,
        repeat: p.repeat,
        error: p.error,
        externalUrl: p.externalUrl,
      }),
    onDuplicate: (p) =>
      startAction(async () => {
        const res = await duplicatePostAction({ id: p.id });
        if ("error" in res) return toast(res.error);
        const at = toWall(new Date(res.scheduledAt), timezone);
        toast(`Duplicated as a draft for ${WEEKDAYS_SHORT[weekdayIndex(at)]} ${clock(at)}`);
      }),
    onStats: (p) => setDialog({ kind: "stats", post: p }),
    onDelete: (p) =>
      startAction(async () => {
        applyOptimistic({ type: "remove", id: p.id });
        const res = await deletePostAction({ id: p.id });
        toast("error" in res ? res.error : p.state === "published" ? "Post removed from the calendar (it stays live on the network)" : "Post deleted");
      }),
  };

  const drag: DragApi = {
    draggingId,
    onDragStart: (p) => setDraggingId(p.id),
    onDragEnd: () => setDraggingId(null),
    onDrop: (id, day, hour) => {
      setDraggingId(null);
      const post = calPosts.find((p) => p.id === id);
      if (!post) return;
      const from = post.at;
      const to = wallDate(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour ?? from.getUTCHours(), from.getUTCMinutes());
      if (to.getTime() === from.getTime()) return;
      const real = fromWall(to, timezone);
      if (real.getTime() < Date.now()) {
        toast("Pick a time that hasn't passed");
        return;
      }
      startAction(async () => {
        applyOptimistic({ type: "move", id, scheduledAt: real });
        const res = await reschedulePostAction({ id, scheduledAt: real.toISOString() });
        if ("error" in res) {
          toast(res.error);
          router.refresh(); // the post may have changed elsewhere; resync after the optimistic move reverts
        } else toast(`Rescheduled to ${WEEKDAYS_SHORT[weekdayIndex(to)]} ${clock(to)}`);
      });
    },
  };

  /* ---------------- channels ---------------- */

  const withBusy = (id: string, fn: () => Promise<void>) => {
    setBusy((b) => new Set(b).add(id));
    startAction(async () => {
      await fn();
      setBusy((b) => {
        const s = new Set(b);
        s.delete(id);
        return s;
      });
    });
  };

  const menu: ChannelMenuApi = {
    onToggleHidden: (c) => toggleHidden(c.id),
    onRename: (c) => setDialog({ kind: "rename", channel: c }),
    onReconnect: (c) => setDialog({ kind: "connect", reconnect: c }),
    onDelete: (c) => setDialog({ kind: "deleteChannel", channel: c }),
    onToggleDisabled: (c) =>
      withBusy(c.id, async () => {
        const disable = c.status !== "disabled";
        const res = await setChannelDisabledAction({ id: c.id, disabled: disable });
        toast("error" in res ? res.error : disable ? `Disabled ${c.name}` : `Enabled ${c.name}`);
      }),
  };

  const label = view === "day" ? dayLabel(cursor) : view === "week" ? weekLabel(weekStart) : monthLabel(cursor);
  const filterable = channels.filter((c) => c.status !== "disabled");
  const aiLimit = okChannels.length ? Math.min(...okChannels.map((c) => c.limit)) : 300;

  return (
    <div className="flex h-full min-h-[480px] gap-px bg-[var(--o-line)]">
      <ChannelsPanel
        channels={channels}
        hidden={hidden}
        busy={busy}
        onCreate={() => openCreate()}
        onAi={() => setDialog({ kind: "ai" })}
        onAddChannel={() => setDialog({ kind: "connect" })}
        menu={menu}
      />

      <section className="flex min-w-0 flex-1 flex-col bg-white">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--o-line)] p-4">
          <div className="flex h-[42px] gap-px overflow-hidden rounded-[8px] border border-[var(--o-line-2)] bg-[var(--o-line-2)] text-[14px]">
            <button
              type="button"
              onClick={() => go(view, stepCursor(view, cursor, -1))}
              aria-label={`Previous ${view}`}
              className="grid place-items-center bg-white px-3 transition-colors hover:bg-[#171717] hover:text-white"
            >
              <CaretLeft size={16} />
            </button>
            <span
              className={cn(
                "grid min-w-[200px] place-items-center bg-white px-3 font-medium tabular-nums transition-opacity max-sm:min-w-[150px] max-sm:text-[13px]",
                navPending && "opacity-60",
              )}
            >
              {label}
            </span>
            <button
              type="button"
              onClick={() => go(view, stepCursor(view, cursor, 1))}
              aria-label={`Next ${view}`}
              className="grid place-items-center bg-white px-3 transition-colors hover:bg-[#171717] hover:text-white"
            >
              <CaretRight size={16} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => go(view, startOfDay(toWall(new Date(), timezone)))}
            className="h-[42px] rounded-[8px] border border-[var(--o-line-2)] px-4 text-[14px] font-medium transition-colors hover:bg-[var(--o-hover)]"
          >
            Today
          </button>
          <div role="tablist" aria-label="Calendar view" className="flex rounded-[8px] border border-[var(--o-line-2)] p-1 text-[14px] font-medium">
            {(["day", "week", "month"] as CalendarView[]).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => go(v, cursor)}
                className={cn(
                  "w-[74px] rounded-[6px] py-1.5 text-center capitalize transition-colors max-sm:w-[58px]",
                  view === v ? "bg-[#171717] text-white" : "text-[var(--o-ink-2)] hover:text-[var(--o-ink)]",
                )}
              >
                {v}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden items-center min-[1400px]:flex" role="group" aria-label="Show channels">
              {filterable.map((c, i) => {
                const off = hidden.has(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={!off}
                    title={`${off ? "Show" : "Hide"} ${c.name} · ${NETWORKS[c.network].label}`}
                    onClick={() => toggleHidden(c.id)}
                    className={cn(
                      "relative rounded-[9px] ring-2 ring-white transition-[filter,opacity,translate] duration-150 hover:z-10 hover:-translate-y-0.5",
                      i > 0 && "-ml-1",
                      off && "opacity-40 grayscale",
                    )}
                  >
                    <ChannelAvatar channel={c} size={30} radius={8} badge={13} />
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setDialog({ kind: "connect" })}
              className="flex h-[42px] items-center gap-1.5 rounded-[8px] border border-[var(--o-line-2)] px-4 text-[14px] font-medium transition-colors hover:bg-[var(--o-hover)] xl:hidden"
            >
              <Plus size={16} />
              <span className="max-sm:hidden">Channel</span>
            </button>
            <button
              type="button"
              onClick={() => openCreate()}
              className="flex h-[42px] items-center gap-1.5 rounded-[8px] bg-[#171717] px-4 text-[14px] font-medium text-white hover:bg-[#171717]/85 xl:hidden"
            >
              <Plus size={16} weight="bold" />
              <span className="max-sm:hidden">Create post</span>
            </button>
          </div>
        </div>

        <div className={cn("flex min-h-0 flex-1 flex-col transition-opacity duration-150", navPending && "opacity-60")}>
          {view === "month" ? (
            <MonthView
              month={cursor}
              posts={calPosts}
              channels={channelMap}
              now={nowWall}
              actions={actions}
              drag={drag}
              onSlot={(at) => openCreate(at)}
              onShowDay={(d) => go("day", d)}
            />
          ) : (
            <WeekView
              days={view === "day" ? [startOfDay(cursor)] : Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))}
              posts={calPosts}
              channels={channelMap}
              now={nowWall}
              actions={actions}
              drag={drag}
              onSlot={(at) => openCreate(at)}
            />
          )}
        </div>
      </section>

      {composer && (
        <Composer
          key={composer.postId ?? "new"}
          init={composer}
          channels={channels}
          timezone={timezone}
          now={nowWall}
          siteDomain={siteDomain}
          onClose={closeComposer}
          onSaved={onSaved}
          onDelete={(id) =>
            startAction(async () => {
              applyOptimistic({ type: "remove", id });
              setComposer(null);
              const res = await deletePostAction({ id });
              toast("error" in res ? res.error : "Post deleted");
            })
          }
        />
      )}

      {dialog?.kind === "connect" && (
        <ConnectDialog
          reconnect={dialog.reconnect}
          groups={groups}
          onClose={() => setDialog(null)}
          onConnected={(message) => {
            setDialog(null);
            toast(message);
          }}
        />
      )}
      {dialog?.kind === "rename" && (
        <RenameDialog
          channel={dialog.channel}
          groups={groups}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            toast("Channel updated");
          }}
        />
      )}
      {dialog?.kind === "deleteChannel" && (
        <ConfirmDialog
          title={`Delete ${dialog.channel.name}?`}
          confirmLabel="Delete channel"
          pending={deleting}
          onClose={() => setDialog(null)}
          onConfirm={() => {
            const c = dialog.channel;
            startDelete(async () => {
              const res = await deleteChannelAction({ id: c.id });
              setDialog(null);
              toast("error" in res ? res.error : `Deleted ${c.name} and ${res.posts} ${res.posts === 1 ? "post" : "posts"}`);
            });
          }}
        >
          This removes the {NETWORKS[dialog.channel.network].label} channel, its stored credentials and every post on it from MRKT, including scheduled ones. Posts already live on {NETWORKS[dialog.channel.network].label} stay
          there.
        </ConfirmDialog>
      )}
      {dialog?.kind === "stats" && (
        <StatsDialog post={dialog.post} channel={channelMap.get(dialog.post.channelId)} timezone={timezone} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "ai" && (
        <AiDraftDialog
          limit={aiLimit}
          onClose={() => setDialog(null)}
          onDraft={(text) => {
            setDialog(null);
            openCreate(undefined, text);
          }}
        />
      )}
    </div>
  );
}
