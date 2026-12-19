"use client";

import { CaretLeft, CaretRight, Plus, X } from "@phosphor-icons/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { NOW, toNaive } from "@/lib/mock/now";
import { hashString } from "@/lib/mock/random";
import {
  CHANNELS,
  COMPOSER_DEFAULT_AT,
  COMPOSER_DEFAULT_TEXT,
  NETWORKS,
  SOCIAL_POSTS,
  type Channel,
  type Network,
  type SocialPost,
} from "@/lib/mock/social";
import { useToast } from "@/components/app/Toast";
import { ChannelsPanel } from "./ChannelsPanel";
import { Composer, type ComposerInit, type ComposerResult } from "./Composer";
import { MonthView } from "./MonthView";
import { ChannelAvatar, NetworkGlyph } from "./network";
import type { CardActions } from "./PostCard";
import { WeekView, type DragApi } from "./WeekView";
import { addDays, clock, dayLabel, monthLabel, parse, startOfDay, startOfWeek, TODAY, weekdayIndex, WEEKDAYS_SHORT, weekLabel } from "./dates";

/* SITE_SPEC 7.12 — Postiz calendar + composer, translated to MRKT's light desk. */

type View = "day" | "week" | "month";

const DEFAULT_CHANNELS = ["li-northwind", "x-northwind"];
const AI_DRAFT =
  "Three things we learned moving our marketing into one customer record:\n\n1. Fewer tabs, faster answers\n2. Every touchpoint lands on the same timeline\n3. Owning the data beats renting it";

/** Reads `?compose=1` (needs its own Suspense boundary: useSearchParams under Cache Components). */
function ComposeParam({ onCompose }: { onCompose: () => void }) {
  const params = useSearchParams();
  const want = params.get("compose") === "1";
  useEffect(() => {
    if (want) onCompose();
  }, [want, onCompose]);
  return null;
}

const ADD_NETWORKS: Network[] = ["linkedin", "x", "instagram", "threads", "bluesky", "youtube", "mastodon", "facebook"];

function AddChannelDialog({ onClose, onPick }: { onClose: () => void; onPick: (n: Network) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Add a channel">
      <div className="absolute inset-0 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={onClose} aria-hidden />
      <div className="relative w-[560px] max-w-full animate-pop rounded-[18px] bg-[var(--o-float-face)] p-6 shadow-[var(--sh-o-menu)] backdrop-blur-[28px] backdrop-saturate-[1.5]">
        <div className="flex items-center">
          <h2 className="text-[20px] leading-7 font-semibold">Add a channel</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="ml-auto grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
            <X size={16} />
          </button>
        </div>
        <p className="mt-1 text-[13px] text-[var(--o-ink-2)]">Pick a network. You sign in on its own page; MRKT never sees your password.</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {ADD_NETWORKS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => onPick(n)}
              className="flex h-[100px] flex-col items-center justify-center gap-2.5 rounded-[8px] bg-white text-[14px] font-medium shadow-[var(--sh-o-panel)] transition-[box-shadow,scale] duration-150 hover:shadow-[inset_0_0_0_1px_#8e4ec6] active:scale-[0.97]"
            >
              <span className="grid size-8 place-items-center rounded-full bg-[var(--o-fill)]">
                <NetworkGlyph network={n} size={18} />
              </span>
              {NETWORKS[n].label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function SocialCalendar() {
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const [posts, setPosts] = useState<SocialPost[]>(SOCIAL_POSTS);
  const [channels, setChannels] = useState<Channel[]>(CHANNELS);
  const [view, setView] = useState<View>("week");
  const [cursor, setCursor] = useState<Date>(TODAY);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [composer, setComposer] = useState<ComposerInit | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const seq = useRef(0);

  const visible = useMemo(() => posts.filter((p) => !hidden.has(p.channelId)).sort((a, b) => a.at.localeCompare(b.at)), [posts, hidden]);
  const weekStart = startOfWeek(cursor);

  const openCreate = useCallback((at: Date = parse(COMPOSER_DEFAULT_AT), text = COMPOSER_DEFAULT_TEXT, tag?: ComposerInit["tag"]) => {
    setComposer((c) => c ?? { mode: "create", at, channelIds: DEFAULT_CHANNELS, text, tag: tag ?? "Launch" });
  }, []);
  const openFromUrl = useCallback(() => openCreate(), [openCreate]);

  const closeComposer = useCallback(() => {
    setComposer(null);
    if (new URLSearchParams(window.location.search).has("compose")) router.replace(pathname, { scroll: false });
  }, [router, pathname]);

  const step = (dir: 1 | -1) => {
    if (view === "day") setCursor((c) => addDays(c, dir));
    else if (view === "week") setCursor((c) => addDays(c, 7 * dir));
    else setCursor((c) => new Date(c.getFullYear(), c.getMonth() + dir, 1));
  };

  const label = view === "day" ? dayLabel(cursor) : view === "week" ? weekLabel(weekStart) : monthLabel(cursor);

  const actions: CardActions = {
    onOpen: (p) =>
      setComposer({ mode: "edit", postId: p.id, at: parse(p.at), channelIds: [p.channelId], text: p.text, tag: p.tag, state: p.state, method: p.method }),
    onDuplicate: (p) => {
      const base = parse(p.at);
      let at = new Date(base.getFullYear(), base.getMonth(), base.getDate(), base.getHours() + 1, base.getMinutes());
      if (at.getTime() < NOW.getTime()) at = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate(), NOW.getHours() + 1);
      seq.current += 1;
      setPosts((ps) => [...ps, { ...p, id: `dup-${seq.current}`, at: toNaive(at), state: "draft", method: "web", error: undefined }]);
      toast(`Duplicated as a draft for ${WEEKDAYS_SHORT[weekdayIndex(at)]} ${clock(at)}`);
    },
    onStats: (p) => {
      const h = hashString(p.id);
      toast(`${formatNumber(800 + (h % 4200))} impressions · ${formatNumber(12 + (h % 180))} clicks`);
    },
    onDelete: (p) => {
      setPosts((ps) => ps.filter((x) => x.id !== p.id));
      toast("Post deleted");
    },
  };

  const drag: DragApi = {
    draggingId,
    onDragStart: (p) => setDraggingId(p.id),
    onDragEnd: () => setDraggingId(null),
    onDrop: (id, day, hour) => {
      setDraggingId(null);
      const post = posts.find((p) => p.id === id);
      if (!post) return;
      const from = parse(post.at);
      const to = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour ?? from.getHours(), from.getMinutes());
      if (to.getTime() === from.getTime()) return;
      if (to.getTime() < NOW.getTime()) {
        toast("Pick a time that hasn't passed");
        return;
      }
      setPosts((ps) => ps.map((p) => (p.id === id ? { ...p, at: toNaive(to), state: p.state === "error" ? "queue" : p.state, error: undefined } : p)));
      toast(`Rescheduled to ${WEEKDAYS_SHORT[weekdayIndex(to)]} ${clock(to)}`);
    },
  };

  const submit = (r: ComposerResult) => {
    const at = toNaive(r.at);
    const make = (channelId: string): SocialPost => {
      seq.current += 1;
      return {
        id: `new-${seq.current}`,
        channelId,
        text: r.texts[channelId],
        at,
        state: r.kind === "draft" ? "draft" : r.kind === "now" ? "published" : "queue",
        tag: r.tag,
        method: "web",
      };
    };
    if (r.kind === "update" && r.postId) {
      const [first, ...rest] = r.channelIds;
      setPosts((ps) => [
        ...ps.map((p) => (p.id === r.postId ? { ...p, channelId: first, text: r.texts[first], at, tag: r.tag, state: p.state === "error" ? "queue" : p.state, error: undefined } : p)),
        ...rest.map(make),
      ]);
      toast("Post updated");
    } else {
      setPosts((ps) => [...ps, ...r.channelIds.map(make)]);
      const n = r.channelIds.length;
      toast(r.kind === "draft" ? "Saved as draft" : r.kind === "now" ? `Posted to ${n} ${n === 1 ? "channel" : "channels"}` : "Added to calendar");
    }
    setCursor(startOfDay(r.at));
    closeComposer();
  };

  const toggleHidden = (id: string) =>
    setHidden((h) => {
      const s = new Set(h);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  const filterable = channels.filter((c) => c.status !== "disabled");

  return (
    <div className="flex h-[calc(100dvh-48px)] gap-px bg-[var(--o-line)] md:h-[calc(100dvh-16px)]">
      <Suspense fallback={null}>
        <ComposeParam onCompose={openFromUrl} />
      </Suspense>

      <ChannelsPanel
        channels={channels}
        hidden={hidden}
        onCreate={() => openCreate()}
        onAi={() => openCreate(parse(COMPOSER_DEFAULT_AT), AI_DRAFT, "Blog")}
        onAddChannel={() => setAddOpen(true)}
        onReconnect={(c) => {
          setChannels((cs) => cs.map((x) => (x.id === c.id ? { ...x, status: "ok" } : x)));
          toast(`Reconnected ${c.name} on ${NETWORKS[c.network].label}`);
        }}
        onToggleDisabled={(c) => {
          setChannels((cs) => cs.map((x) => (x.id === c.id ? { ...x, status: x.status === "disabled" ? "ok" : "disabled" } : x)));
          toast(c.status === "disabled" ? `Enabled ${c.name}` : `Disabled ${c.name}`);
        }}
        onToggleHidden={(c) => toggleHidden(c.id)}
      />

      <section className="flex min-w-0 flex-1 flex-col bg-white">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--o-line)] p-4">
          <div className="flex h-[42px] gap-px overflow-hidden rounded-[8px] border border-[var(--o-line-2)] bg-[var(--o-line-2)] text-[14px]">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label={`Previous ${view}`}
              className="grid place-items-center bg-white px-3 transition-colors hover:bg-[#171717] hover:text-white"
            >
              <CaretLeft size={16} />
            </button>
            <span className="grid min-w-[200px] place-items-center bg-white px-3 font-medium tabular-nums max-sm:min-w-[150px] max-sm:text-[13px]">{label}</span>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label={`Next ${view}`}
              className="grid place-items-center bg-white px-3 transition-colors hover:bg-[#171717] hover:text-white"
            >
              <CaretRight size={16} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCursor(TODAY)}
            className="h-[42px] rounded-[8px] border border-[var(--o-line-2)] px-4 text-[14px] font-medium transition-colors hover:bg-[var(--o-hover)]"
          >
            Today
          </button>
          <div role="tablist" aria-label="Calendar view" className="flex rounded-[8px] border border-[var(--o-line-2)] p-1 text-[14px] font-medium">
            {(["day", "week", "month"] as View[]).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                onClick={() => setView(v)}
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
              onClick={() => openCreate()}
              className="flex h-[42px] items-center gap-1.5 rounded-[8px] bg-[#171717] px-4 text-[14px] font-medium text-white hover:bg-[#171717]/85 xl:hidden"
            >
              <Plus size={16} weight="bold" />
              <span className="max-sm:hidden">Create post</span>
            </button>
          </div>
        </div>

        {view === "month" ? (
          <MonthView
            month={cursor}
            posts={visible}
            actions={actions}
            drag={drag}
            onSlot={(at) => openCreate(at)}
            onShowDay={(d) => {
              setCursor(d);
              setView("day");
            }}
          />
        ) : (
          <WeekView
            days={view === "day" ? [startOfDay(cursor)] : Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))}
            posts={visible}
            actions={actions}
            drag={drag}
            onSlot={(at) => openCreate(at)}
          />
        )}
      </section>

      {composer && <Composer key={composer.postId ?? "new"} init={composer} channels={channels} onClose={closeComposer} onSubmit={submit} onDelete={(id) => {
        setPosts((ps) => ps.filter((p) => p.id !== id));
        toast("Post deleted");
        closeComposer();
      }} />}

      {addOpen && (
        <AddChannelDialog
          onClose={() => setAddOpen(false)}
          onPick={(n) => {
            setAddOpen(false);
            toast(`Opening ${NETWORKS[n].label} to connect a channel`);
          }}
        />
      )}
    </div>
  );
}
