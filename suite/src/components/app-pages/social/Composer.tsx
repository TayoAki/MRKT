"use client";

import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  CaretDown,
  CaretLeft,
  CaretRight,
  ChatCircle,
  Check,
  CircleNotch,
  Globe,
  Heart,
  Link as LinkIcon,
  ListBullets,
  PaperPlaneRight,
  Repeat,
  ShareFat,
  Smiley,
  Sparkle,
  TextB,
  TextUnderline,
  ThumbsUp,
  Trash,
  Warning,
  X,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/app/Toast";
import { aiRewriteAction, savePostAction } from "@/app/app/social/actions";
import {
  DEFAULT_TAG_COLOR,
  METHODS,
  NETWORKS,
  REPEAT_LABELS,
  TAG_NAMES,
  TAGS,
  tagColor,
  textLength,
  type ChannelView,
  type Method,
  type Network,
  type PostState,
  type Repeat as RepeatRule,
} from "./config";
import { ChannelAvatar, NetworkGlyph } from "./network";
import { addDays, DEFAULT_HOURS, fromWall, isPastSlot, slotLabel, startOfDay, wallDate, WEEKDAYS_SHORT, weekdayIndex } from "./dates";

/* Postiz composer, light (SITE_SPEC 7.12, research/postiz.md §5.3B). Saves through Server Actions. */

export type ComposerInit = {
  mode: "create" | "edit";
  postId?: string;
  /** Wall date in the workspace zone. */
  at: Date;
  channelIds: string[];
  text: string;
  tag: string | null;
  state?: PostState;
  method?: Method;
  repeat?: RepeatRule | null;
  error?: string | null;
  externalUrl?: string | null;
};

export type ComposerSaved = { message: string; at: Date };


/* Unicode bold / underline, the way social networks show "formatting" in plain text. */
function toBold(s: string): string {
  return [...s]
    .map((ch) => {
      const c = ch.codePointAt(0)!;
      if (c >= 65 && c <= 90) return String.fromCodePoint(0x1d5d4 + c - 65);
      if (c >= 97 && c <= 122) return String.fromCodePoint(0x1d5ee + c - 97);
      if (c >= 48 && c <= 57) return String.fromCodePoint(0x1d7ec + c - 48);
      return ch;
    })
    .join("");
}
function toUnderline(s: string): string {
  return [...s].map((ch) => (ch === "\n" || ch === " " ? ch : ch + "\u0332")).join("");
}

const EMOJIS = ["👇", "🚀", "✨", "📅", "💡", "🙌", "📈", "✅"];

/** Popover that closes on outside pointer-down and Esc. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);
  return { open, setOpen, ref };
}

const menuPanel =
  "absolute z-40 animate-pop rounded-[12px] bg-white p-1 shadow-[var(--sh-o-menu)] [--gap:0ms]";
const menuItem =
  "flex h-8 w-full items-center gap-2 rounded-[8px] px-2.5 text-left text-[13px] font-medium text-[var(--o-ink)] hover:bg-[var(--o-hover)]";

function ToolButton({ label, onClick, children, active }: { label: string; onClick: () => void; children: ReactNode; active?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "grid size-[30px] place-items-center rounded-[6px] text-[var(--o-ink-2)] transition-colors hover:bg-[rgba(20,36,52,.09)] hover:text-[var(--o-ink)]",
        active ? "bg-[var(--o-accent-tint)] text-[var(--o-accent)]" : "bg-[var(--o-fill)]",
      )}
    >
      {children}
    </button>
  );
}

export function Composer({
  init,
  channels,
  timezone,
  now,
  siteDomain,
  onClose,
  onSaved,
  onDelete,
}: {
  init: ComposerInit;
  channels: ChannelView[];
  timezone: string;
  /** Current wall time in the workspace zone. */
  now: Date;
  siteDomain: string;
  onClose: () => void;
  onSaved: (r: ComposerSaved) => void;
  onDelete: (postId: string) => void;
}) {
  const { toast } = useToast();
  const pickable = channels.filter((c) => c.status !== "disabled" || init.channelIds.includes(c.id));
  const [selected, setSelected] = useState<string[]>(init.channelIds.filter((id) => channels.some((c) => c.id === id)));
  const [tabChoice, setTab] = useState<string>("global");
  const [text, setText] = useState(init.text);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [tag, setTag] = useState<string | null>(init.tag);
  const [repeat, setRepeat] = useState<RepeatRule | null>(init.repeat ?? null);
  const [at, setAt] = useState<Date>(init.at);
  const [weekOffset, setWeekOffset] = useState(0);
  const [pending, startSave] = useTransition();
  const [aiBusy, startAi] = useTransition();
  const area = useRef<HTMLTextAreaElement>(null);
  const { open: emojiOpen, setOpen: setEmojiOpen, ref: emojiRef } = usePopover();
  const { open: aiOpen, setOpen: setAiOpen, ref: aiRef } = usePopover();
  const { open: tagOpen, setOpen: setTagOpen, ref: tagRef } = usePopover();
  const { open: repeatOpen, setOpen: setRepeatOpen, ref: repeatRef } = usePopover();
  const { open: dateOpen, setOpen: setDateOpen, ref: dateRef } = usePopover();

  const published = init.state === "published";
  const editing = init.mode === "edit";
  // A removed channel can't stay the active tab.
  const tab = tabChoice !== "global" && !selected.includes(tabChoice) ? "global" : tabChoice;
  const selChannels = selected.map((id) => channels.find((c) => c.id === id)).filter((c): c is ChannelView => !!c);
  const activeChannel = tab === "global" ? null : selChannels.find((c) => c.id === tab) ?? null;
  const value = activeChannel ? (overrides[activeChannel.id] ?? text) : text;
  const textFor = (id: string) => overrides[id] ?? text;

  // Esc closes; focus the editor on open.
  useEffect(() => {
    requestAnimationFrame(() => area.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const setValue = (v: string) => {
    if (activeChannel) setOverrides((o) => ({ ...o, [activeChannel.id]: v }));
    else setText(v);
  };

  /** Replace the textarea selection through `fn`, keeping the caret after it. */
  const transform = (fn: (s: string) => string, insertIfEmpty?: string) => {
    const el = area.current;
    if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    const sel = value.slice(a, b);
    const out = sel ? fn(sel) : (insertIfEmpty ?? "");
    const next = value.slice(0, a) + out + value.slice(b);
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + out.length, a + out.length);
    });
  };

  const limits = selChannels.map((c) => ({ c, n: textLength(textFor(c.id), c.network), limit: c.limit }));
  const shown = activeChannel
    ? limits.find((l) => l.c.id === activeChannel.id)
    : limits.length
      ? limits.reduce((a, b) => (b.limit < a.limit ? b : a))
      : null;
  const anyOver = limits.some((l) => l.n > l.limit);
  const tightest = limits.length ? Math.min(...limits.map((l) => l.limit)) : null;
  const unready = selChannels.filter((c) => c.status !== "ok");

  const previewChannel: ChannelView | null = activeChannel ?? selChannels.find((c) => c.network === "linkedin") ?? selChannels[0] ?? null;

  const noChannel = selected.length === 0;
  const empty = selChannels.length > 0 ? selChannels.every((c) => textFor(c.id).trim() === "") : text.trim() === "";
  const pastTime = at.getTime() < now.getTime() - 60_000;

  const submit = (intent: "draft" | "schedule" | "now") => {
    const texts: Record<string, string> = {};
    for (const c of selChannels) texts[c.id] = textFor(c.id);
    startSave(async () => {
      const res = await savePostAction({
        postId: init.postId,
        channelIds: selected,
        texts,
        tag,
        repeat,
        intent,
        scheduledAt: fromWall(at, timezone).toISOString(),
      });
      if ("error" in res) {
        toast(res.error);
        return;
      }
      const n = selected.length;
      const where = `${n} ${n === 1 ? "channel" : "channels"}`;
      const message =
        intent === "draft"
          ? editing && init.state === "queue"
            ? "Moved to drafts"
            : "Saved as draft"
          : intent === "now"
            ? `Posting to ${where} now`
            : editing && init.state === "queue"
              ? "Post updated"
              : "Added to calendar";
      onSaved({ message, at: intent === "now" ? now : at });
    });
  };

  /** AI rewrite into the global text or a channel's override. */
  const rewrite = (targets: ChannelView[] | null, mode: "rewrite" | "shorten", network: Network, limit: number) => {
    const source = targets?.length ? textFor(targets[0].id) : value;
    setAiOpen(false);
    startAi(async () => {
      const res = await aiRewriteAction({ text: source, network, limit, mode });
      if ("error" in res) {
        toast(res.error);
        return;
      }
      if (targets?.length) setOverrides((o) => ({ ...o, ...Object.fromEntries(targets.map((c) => [c.id, res.text])) }));
      else setValue(res.text);
      toast(mode === "shorten" ? "Shortened with AI" : `Rewritten for ${NETWORKS[network].label}`);
    });
  };
  const aiNetworks = [...new Set((activeChannel ? [activeChannel] : selChannels).map((c) => c.network))];

  const weekStart = addDays(startOfDay(now), weekOffset * 7);
  const dayOptions = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const timeOptions = [8, 9, 10, 12, 15, 17, 19];
  const busy = pending || aiBusy;
  const primaryLabel = noChannel ? "Select a channel above" : editing && init.state === "queue" ? "Update" : "Add to calendar";
  const blockReason = anyOver
    ? "The text is over a channel's limit"
    : unready.length
      ? `${unready[0].name} isn't connected; save a draft or reconnect it`
      : pastTime
        ? "Pick a time that hasn't passed"
        : undefined;

  return (
    <div className="fixed inset-0 z-50 p-3 sm:p-10" role="dialog" aria-modal="true" aria-label={init.mode === "edit" ? "Edit post" : "Create post"}>
      <div className="absolute inset-0 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={onClose} aria-hidden />
      <div className="relative mx-auto flex h-full max-w-[1200px] animate-pop flex-col overflow-hidden rounded-[20px] bg-white text-[var(--o-ink)] shadow-[var(--sh-o-menu)]">
        <div className="flex min-h-0 flex-1">
          {/* Editor column */}
          <section className="flex min-w-0 flex-1 flex-col border-r border-[var(--o-line)]">
            <header className="flex h-[65px] shrink-0 items-center gap-3 border-b border-[var(--o-line)] px-5 text-[20px] font-semibold">
              {editing ? (published ? "Published post" : "Edit post") : "Create post"}
              {editing && init.method && (
                <span
                  className="rounded-full px-1.5 text-[10px] leading-4 font-bold text-white uppercase"
                  style={{ background: METHODS[init.method].color }}
                  title={`Created via ${METHODS[init.method].label}`}
                >
                  {METHODS[init.method].label}
                </span>
              )}
              <button type="button" onClick={onClose} aria-label="Close" className="ml-auto grid size-8 place-items-center rounded-[8px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] md:hidden">
                <X size={18} />
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {/* Channel picker */}
              <div className="flex flex-wrap gap-3 p-5" role="group" aria-label="Channels">
                {pickable.map((c) => {
                  const on = selected.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      disabled={published}
                      title={`${c.name} · ${NETWORKS[c.network].label}${c.status === "reconnect" ? " · not connected" : ""}`}
                      onClick={() => setSelected((s) => (on ? s.filter((x) => x !== c.id) : [...s, c.id]))}
                      className={cn(
                        "group/pick relative rounded-full border-2 p-0.5 transition-[border-color] duration-150",
                        on ? "border-[#8e4ec6]" : "border-transparent",
                      )}
                    >
                      <ChannelAvatar
                        channel={c}
                        size={42}
                        round
                        badge={16}
                        className={cn("transition-[filter,opacity] duration-150", !on && "opacity-60 grayscale group-hover/pick:opacity-90")}
                      />
                      {c.status === "reconnect" && (
                        <span className="absolute -top-0.5 -left-0.5 grid size-[15px] place-items-center rounded-full bg-[#e5484d] text-[10px] font-bold text-white ring-2 ring-white">!</span>
                      )}
                    </button>
                  );
                })}
              </div>
              {pickable.length === 0 && (
                <p className="-mt-2 px-5 pb-3 text-[13px] text-[var(--o-ink-2)]">No channels yet. Add one from the Channels panel (Bluesky, Mastodon or a webhook) to publish; you can still save a draft once one exists.</p>
              )}
              {!published && unready.length > 0 && (
                <p className="-mt-2 px-5 pb-3 text-xs text-[#c0362c]">
                  {unready.length === 1 ? `${unready[0].name} isn't connected` : `${unready.length} selected channels aren't connected`}, so this can only be saved as a draft. Reconnect from the channel menu to schedule it.
                </p>
              )}
              {editing && init.error && init.state === "error" && (
                <div className="mx-5 mb-4 flex items-start gap-2 rounded-[10px] bg-[rgba(192,54,44,.08)] px-3 py-2 text-[13px] text-[#c0362c]">
                  <Warning size={16} className="mt-0.5 shrink-0" />
                  <span>
                    <b className="font-semibold">Publishing failed.</b> {init.error}
                  </span>
                </div>
              )}

              {/* Global / per-channel tabs */}
              <div className="flex flex-wrap gap-2 px-5" role="tablist" aria-label="Edit content for">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "global"}
                  title="Global: shared by every channel"
                  onClick={() => setTab("global")}
                  className={cn(
                    "grid size-10 place-items-center rounded-[8px] bg-[var(--o-fill)] transition-colors",
                    tab === "global" ? "text-[#d6409f] ring-1 ring-[#d6409f]" : "text-[var(--o-ink-2)] hover:bg-[rgba(20,36,52,.08)]",
                  )}
                >
                  <Globe size={20} />
                </button>
                {selChannels.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === c.id}
                    title={`Customize for ${c.name} · ${NETWORKS[c.network].label}`}
                    onClick={() => setTab(c.id)}
                    className={cn(
                      "relative grid size-10 place-items-center rounded-[8px] bg-[var(--o-fill)] transition-colors",
                      tab === c.id ? "ring-1 ring-[#d6409f]" : "hover:bg-[rgba(20,36,52,.08)]",
                    )}
                  >
                    <ChannelAvatar channel={c} size={26} radius={6} badge={12} />
                    {overrides[c.id] !== undefined && <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-[#d6409f] ring-2 ring-white" aria-label="Customized" />}
                  </button>
                ))}
              </div>

              {activeChannel && (
                <div className="mx-5 mt-4 flex items-center gap-2 text-[13px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#d6409f]">
                    <i className="size-1.5 rounded-full bg-[#d6409f]" />
                    Editing a specific network
                  </span>
                  <span className="text-[var(--o-ink-3)]">
                    {activeChannel.name} · {NETWORKS[activeChannel.network].label}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setOverrides((o) => {
                        const next = { ...o };
                        delete next[activeChannel.id];
                        return next;
                      });
                      setTab("global");
                    }}
                    className="ml-auto inline-flex items-center gap-1 font-medium text-[var(--o-ink-2)] hover:text-[var(--o-ink)]"
                  >
                    <ArrowCounterClockwise size={14} />
                    Back to global
                  </button>
                </div>
              )}

              <textarea
                ref={area}
                value={value}
                readOnly={published}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Write something…"
                aria-label="Post text"
                className="mt-2 block min-h-[220px] w-full resize-none bg-transparent px-5 py-4 text-[15px] leading-6 outline-none placeholder:text-[var(--o-ink-4)]"
              />

              {/* Toolbar + counter */}
              <div className="flex flex-wrap items-center gap-1 px-5 pb-5">
                <ToolButton label="Bold" onClick={() => transform(toBold)}>
                  <TextB size={16} weight="bold" />
                </ToolButton>
                <ToolButton label="Underline" onClick={() => transform(toUnderline)}>
                  <TextUnderline size={16} />
                </ToolButton>
                <ToolButton
                  label="List"
                  onClick={() =>
                    transform(
                      (s) =>
                        s
                          .split("\n")
                          .map((l) => (l.startsWith("• ") ? l : `• ${l}`))
                          .join("\n"),
                      "\n• ",
                    )
                  }
                >
                  <ListBullets size={16} />
                </ToolButton>
                <ToolButton label="Link" onClick={() => transform((s) => s, ` https://${siteDomain}`)}>
                  <LinkIcon size={16} />
                </ToolButton>
                <div ref={emojiRef} className="relative">
                  <ToolButton label="Emoji" active={emojiOpen} onClick={() => setEmojiOpen(!emojiOpen)}>
                    <Smiley size={16} />
                  </ToolButton>
                  {emojiOpen && (
                    <div className={cn(menuPanel, "top-9 left-0 grid w-[176px] grid-cols-4 gap-0.5")}>
                      {EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            transform((s) => s + em, em);
                            setEmojiOpen(false);
                          }}
                          className="grid h-9 place-items-center rounded-[8px] text-[18px] hover:bg-[var(--o-hover)]"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div ref={aiRef} className="relative">
                  <ToolButton label="Write with AI" active={aiOpen} onClick={() => !published && setAiOpen(!aiOpen)}>
                    {aiBusy ? <CircleNotch size={16} className="animate-spin text-[#d6409f]" /> : <Sparkle size={16} weight="fill" className="text-[#d6409f]" />}
                  </ToolButton>
                  {aiOpen && (
                    <div className={cn(menuPanel, "top-9 left-0 w-[250px]")}>
                      {aiNetworks.map((n) => {
                        const targets = activeChannel ? null : selChannels.filter((c) => c.network === n);
                        const limit = Math.min(...(activeChannel ? [activeChannel.limit] : selChannels.filter((c) => c.network === n).map((c) => c.limit)));
                        return (
                          <button key={n} type="button" className={menuItem} onClick={() => rewrite(selChannels.length > 1 ? targets : null, "rewrite", n, limit)}>
                            <NetworkGlyph network={n} size={14} />
                            Rewrite for {NETWORKS[n].label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        className={menuItem}
                        disabled={!value.trim()}
                        onClick={() => rewrite(null, "shorten", activeChannel?.network ?? previewChannel?.network ?? "x", (activeChannel ? activeChannel.limit : tightest) ?? 280)}
                      >
                        <Sparkle size={14} weight="fill" className="text-[#d6409f]" />
                        Shorten to fit {(activeChannel ? activeChannel.limit : tightest) ? `${((activeChannel ? activeChannel.limit : tightest) ?? 280).toLocaleString("en-US")} characters` : "280 characters"}
                      </button>
                      {aiNetworks.length === 0 && <p className="px-2.5 pb-1 text-xs text-[var(--o-ink-3)]">Select channels to rewrite for their networks.</p>}
                    </div>
                  )}
                </div>

                {/* Limit-aware character counter */}
                {shown && (
                  <div className="group/counter relative ml-auto">
                    <span
                      tabIndex={0}
                      className={cn(
                        "flex h-[30px] cursor-default items-center gap-1 rounded-[6px] px-1.5 text-[10px] font-semibold tabular-nums outline-none",
                        shown.n > shown.limit ? "bg-[#e5484d] text-white" : "border border-[var(--o-line-2)] text-[var(--o-ink-2)]",
                      )}
                    >
                      {shown.n > shown.limit ? <X size={11} weight="bold" /> : <Check size={11} weight="bold" className="text-[#30a46c]" />}
                      {shown.n.toLocaleString("en-US")}/{shown.limit.toLocaleString("en-US")}
                    </span>
                    {!activeChannel && (
                      <div className="invisible absolute right-0 bottom-[calc(100%+8px)] z-30 w-max rounded-[12px] bg-white p-3 opacity-0 shadow-[var(--sh-o-menu)] transition-[opacity,visibility] duration-150 group-hover/counter:visible group-hover/counter:opacity-100 group-focus-within/counter:visible group-focus-within/counter:opacity-100">
                        <div className="grid grid-cols-[16px_auto_auto] items-center gap-x-2 gap-y-1.5 text-[12px]">
                          {limits.map(({ c, n, limit }) => (
                            <div key={c.id} className="contents">
                              <NetworkGlyph network={c.network} size={14} />
                              <span className="text-[var(--o-ink-2)]">
                                {c.name} ({NETWORKS[c.network].label}):
                              </span>
                              <span className={cn("text-right font-semibold tabular-nums", n > limit ? "text-[#e5484d]" : "text-[var(--o-ink)]")}>
                                {n.toLocaleString("en-US")}/{limit.toLocaleString("en-US")}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Preview column */}
          <section className="hidden w-[440px] shrink-0 flex-col bg-[var(--o-canvas)] md:flex xl:w-[520px]">
            <header className="flex h-[65px] shrink-0 items-center border-b border-[var(--o-line)] px-5 text-[20px] font-semibold">
              Preview
              {previewChannel && (
                <span className="ml-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--o-ink-3)]">
                  <NetworkGlyph network={previewChannel.network} size={14} />
                  {NETWORKS[previewChannel.network].label}
                </span>
              )}
              <button type="button" onClick={onClose} aria-label="Close" className="ml-auto grid size-8 place-items-center rounded-[8px] text-[var(--o-ink-3)] hover:bg-[rgba(20,36,52,.06)]">
                <X size={18} />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {previewChannel ? (
                <Preview channel={previewChannel} text={textFor(previewChannel.id)} at={fromWall(at, timezone)} />
              ) : (
                <p className="text-[13px] text-[var(--o-ink-3)]">Pick a channel to see how the post will look.</p>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="flex min-h-[84px] shrink-0 flex-wrap items-center gap-3 border-t border-[var(--o-line)] px-5 py-3">
          <div ref={tagRef} className="relative hidden sm:block">
            <button type="button" onClick={() => setTagOpen(!tagOpen)} className="flex h-11 items-center gap-2 rounded-[8px] px-3 text-[14px] font-medium hover:bg-[var(--o-hover)]">
              <i className="size-2.5 rounded-full" style={{ background: tagColor(tag) }} />
              {tag ?? "No tag"}
              <CaretDown size={12} className="text-[var(--o-ink-3)]" />
            </button>
            {tagOpen && (
              <div className={cn(menuPanel, "bottom-12 left-0 w-44")}>
                {TAG_NAMES.map((t) => (
                  <button key={t} type="button" className={menuItem} onClick={() => (setTag(t), setTagOpen(false))}>
                    <i className="size-2.5 rounded-full" style={{ background: TAGS[t] }} />
                    {t}
                    {tag === t && <Check size={14} className="ml-auto text-[var(--o-accent)]" />}
                  </button>
                ))}
                <button type="button" className={menuItem} onClick={() => (setTag(null), setTagOpen(false))}>
                  <i className="size-2.5 rounded-full" style={{ background: DEFAULT_TAG_COLOR }} />
                  No tag
                  {!tag && <Check size={14} className="ml-auto text-[var(--o-accent)]" />}
                </button>
              </div>
            )}
          </div>
          <div ref={repeatRef} className="relative hidden sm:block">
            <button type="button" onClick={() => setRepeatOpen(!repeatOpen)} className="flex h-11 items-center gap-2 rounded-[8px] px-3 text-[14px] font-medium text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]">
              <Repeat size={16} />
              Repeat: {REPEAT_LABELS[repeat ?? "never"].toLowerCase()}
            </button>
            {repeatOpen && (
              <div className={cn(menuPanel, "bottom-12 left-0 w-44")}>
                {(["never", "day", "week", "month"] as const).map((r) => (
                  <button key={r} type="button" className={menuItem} onClick={() => (setRepeat(r === "never" ? null : r), setRepeatOpen(false))}>
                    {REPEAT_LABELS[r]}
                    {(repeat ?? "never") === r && <Check size={14} className="ml-auto text-[var(--o-accent)]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          {editing && init.postId && (
            <button type="button" disabled={busy} onClick={() => onDelete(init.postId!)} className="flex h-11 items-center gap-1.5 rounded-[8px] px-3 text-[15px] font-semibold text-[#e5484d] hover:bg-[rgba(229,72,77,.08)]">
              <Trash size={16} />
              <span className="hidden sm:inline">Delete post</span>
            </button>
          )}

          <div className="ml-auto flex flex-wrap items-center gap-3">
            <div ref={dateRef} className="relative">
              <button
                type="button"
                disabled={published}
                onClick={() => setDateOpen(!dateOpen)}
                className="flex h-11 items-center gap-2 rounded-[8px] bg-[var(--o-raised)] px-3.5 text-[14px] font-medium shadow-[var(--sh-o-raised)] hover:bg-white disabled:opacity-60"
              >
                {slotLabel(at)}
                {!published && <CaretDown size={12} className="text-[var(--o-ink-3)]" />}
              </button>
              {dateOpen && (
                <div className={cn(menuPanel, "right-0 bottom-12 w-[312px] p-3")}>
                  <div className="mb-1.5 flex items-center text-xs text-[var(--o-ink-3)]">
                    Day
                    <span className="ml-auto flex gap-1">
                      <button
                        type="button"
                        aria-label="Earlier days"
                        disabled={weekOffset <= 0}
                        onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
                        className="grid size-6 place-items-center rounded-[6px] text-[var(--o-ink-2)] hover:bg-[var(--o-hover)] disabled:opacity-35"
                      >
                        <CaretLeft size={12} weight="bold" />
                      </button>
                      <button
                        type="button"
                        aria-label="Later days"
                        onClick={() => setWeekOffset((w) => w + 1)}
                        className="grid size-6 place-items-center rounded-[6px] text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]"
                      >
                        <CaretRight size={12} weight="bold" />
                      </button>
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {dayOptions.map((d) => {
                      const on = startOfDay(at).getTime() === d.getTime();
                      return (
                        <button
                          key={d.toISOString()}
                          type="button"
                          onClick={() => {
                            let h = at.getUTCHours();
                            let m = at.getUTCMinutes();
                            if (isPastSlot(d, h, now)) {
                              h = Math.min(23, now.getUTCHours() + 1);
                              m = 0;
                            }
                            setAt(wallDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), h, m));
                          }}
                          className={cn(
                            "flex h-12 flex-col items-center justify-center rounded-[8px] text-[11px] font-medium",
                            on ? "bg-[#171717] text-white" : "bg-[var(--o-fill)] text-[var(--o-ink-2)] hover:bg-[rgba(20,36,52,.08)]",
                          )}
                        >
                          {WEEKDAYS_SHORT[weekdayIndex(d)]}
                          <span className="text-[14px] font-semibold tabular-nums">{d.getUTCDate()}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 mb-1.5 text-xs text-[var(--o-ink-3)]">Time</div>
                  <div className="flex flex-wrap gap-1">
                    {timeOptions.map((h) => {
                      const past = isPastSlot(at, h, now);
                      const on = at.getUTCHours() === h && at.getUTCMinutes() === 0;
                      return (
                        <button
                          key={h}
                          type="button"
                          disabled={past}
                          onClick={() => setAt(wallDate(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate(), h))}
                          className={cn(
                            "h-8 rounded-[8px] px-2.5 text-[13px] font-medium tabular-nums disabled:opacity-35",
                            on ? "bg-[#171717] text-white" : "bg-[var(--o-fill)] text-[var(--o-ink-2)] hover:bg-[rgba(20,36,52,.08)]",
                          )}
                        >
                          {h % 12 || 12}:00 {h < 12 ? "AM" : "PM"}
                        </button>
                      );
                    })}
                  </div>
                  <label className="mt-2 flex items-center gap-2 text-xs text-[var(--o-ink-3)]">
                    Exact time
                    <input
                      type="time"
                      value={`${String(at.getUTCHours()).padStart(2, "0")}:${String(at.getUTCMinutes()).padStart(2, "0")}`}
                      onChange={(e) => {
                        const [h, m] = e.target.value.split(":").map(Number);
                        if (Number.isFinite(h) && Number.isFinite(m)) setAt(wallDate(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate(), h, m));
                      }}
                      className="h-8 rounded-[8px] bg-[var(--o-field)] px-2 text-[13px] text-[var(--o-ink)] tabular-nums shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]"
                    />
                  </label>
                  <p className="mt-3 text-xs text-[var(--o-ink-3)]">
                    Times are in {timezone.replace(/_/g, " ")}. The calendar shows {DEFAULT_HOURS.first}:00 – {DEFAULT_HOURS.last}:00 and widens for posts outside it.
                  </p>
                </div>
              )}
            </div>

            {published && init.externalUrl && (
              <a
                href={init.externalUrl}
                target="_blank"
                rel="noreferrer"
                className="flex h-11 items-center gap-1.5 rounded-[8px] bg-[var(--o-fill)] px-4 text-[15px] font-semibold hover:bg-[rgba(20,36,52,.08)]"
              >
                View post
                <ArrowSquareOut size={15} />
              </a>
            )}

            {!published && (
              <button
                type="button"
                disabled={noChannel || empty || busy}
                onClick={() => submit("draft")}
                className="hidden h-11 rounded-[8px] bg-[var(--o-fill)] px-5 text-[15px] font-semibold transition-[background-color,scale] duration-150 hover:bg-[rgba(20,36,52,.08)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 sm:block"
              >
                {editing && init.state === "queue" ? "Move to drafts" : "Save as draft"}
              </button>
            )}

            {published ? (
              <span className="flex h-11 items-center gap-2 rounded-[8px] bg-[#e6f6eb] px-4 text-[15px] font-semibold text-[#00824d]">
                <Check size={16} weight="bold" />
                Published
              </span>
            ) : (
              <div className="flex h-11 min-w-[180px] overflow-visible rounded-[8px] bg-[#171717] text-white">
                <button
                  type="button"
                  disabled={noChannel || empty || busy || !!blockReason}
                  onClick={() => submit("schedule")}
                  title={blockReason}
                  className="flex flex-1 items-center justify-center gap-2 rounded-l-[8px] px-5 text-[15px] font-semibold transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:text-white/60 disabled:hover:bg-transparent"
                >
                  {pending && <CircleNotch size={16} className="animate-spin" />}
                  {primaryLabel}
                </button>
                {!noChannel && (
                  <div className="group/caret relative border-l border-white/15">
                    <button type="button" aria-label="More publish options" className="grid h-full w-10 place-items-center rounded-r-[8px] hover:bg-white/10">
                      <CaretDown size={14} weight="bold" />
                    </button>
                    <div className="invisible absolute right-0 bottom-full z-40 w-[206px] pb-2 opacity-0 transition-[opacity,visibility] duration-150 group-focus-within/caret:visible group-focus-within/caret:opacity-100 group-hover/caret:visible group-hover/caret:opacity-100">
                      <div className="rounded-[12px] bg-white p-2 shadow-[var(--sh-o-menu)]">
                        <button
                          type="button"
                          disabled={empty || anyOver || busy || unready.length > 0}
                          title={anyOver ? "The text is over a channel's limit" : unready.length ? `${unready[0].name} isn't connected` : undefined}
                          onClick={() => submit("now")}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-[#d6409f] text-[15px] font-semibold text-white transition-colors hover:bg-[#c2298a] disabled:opacity-50"
                        >
                          <PaperPlaneRight size={16} weight="fill" />
                          Post now
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}

/* ---------- Per-network previews ---------- */

function Preview({ channel, text, at }: { channel: ChannelView; text: string; at: Date }) {
  const body = text.trim() ? text : "Your post will appear here.";
  const handle = channel.handle ?? "";
  if (channel.network === "webhook") {
    const url = body.match(/https?:\/\/[^\s<>"']+/)?.[0]?.replace(/[.,;:!?)]+$/, "") ?? null;
    const payload = { text: body, scheduledAt: at.toISOString(), channel: channel.name, url };
    return (
      <article className="overflow-hidden rounded-[12px] bg-white shadow-[var(--sh-o-panel)]">
        <div className="flex items-center gap-2 border-b border-[var(--o-line)] px-4 py-3 text-[13px]">
          <NetworkGlyph network="webhook" size={16} />
          <span className="font-semibold">POST</span>
          <span className="truncate text-[var(--o-ink-3)]">{handle || "your endpoint"}</span>
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-5 break-words whitespace-pre-wrap text-[var(--o-ink-2)]">{JSON.stringify(payload, null, 2)}</pre>
      </article>
    );
  }
  if (channel.network === "linkedin") {
    return (
      <article className="overflow-hidden rounded-[12px] bg-white shadow-[var(--sh-o-panel)]">
        <div className="flex gap-3 p-4 pb-3">
          <ChannelAvatar channel={channel} size={48} radius={8} />
          <div className="min-w-0">
            <div className="text-[14px] font-semibold">{channel.name}</div>
            <div className="truncate text-[12px] text-[#666]">{handle || "LinkedIn"}</div>
            <div className="flex items-center gap-1 text-[12px] text-[#666]">
              Now · <Globe size={11} />
            </div>
          </div>
        </div>
        <p className="px-4 pb-3 text-[14px] leading-5 break-words whitespace-pre-line text-[#191919]">{body}</p>
        <div className="mx-4 grid grid-cols-4 border-t border-[#e8e8e8] py-1 text-[13px] font-semibold text-[#666]">
          {[
            { icon: <ThumbsUp size={16} />, label: "Like" },
            { icon: <ChatCircle size={16} />, label: "Comment" },
            { icon: <Repeat size={16} />, label: "Repost" },
            { icon: <PaperPlaneRight size={16} />, label: "Send" },
          ].map((a) => (
            <span key={a.label} className="flex h-9 items-center justify-center gap-1.5 rounded-[4px]">
              {a.icon}
              {a.label}
            </span>
          ))}
        </div>
      </article>
    );
  }
  if (channel.network === "instagram") {
    return (
      <article className="overflow-hidden rounded-[12px] bg-white shadow-[var(--sh-o-panel)]">
        <div className="flex items-center gap-2.5 p-3">
          <span className="rounded-full bg-[linear-gradient(45deg,#f9ce34,#ee2a7b,#6228d7)] p-[2px]">
            <ChannelAvatar channel={channel} size={30} round className="ring-2 ring-white" />
          </span>
          <span className="text-[13px] font-semibold">{handle.replace("@", "") || channel.name}</span>
        </div>
        <p className="p-3 pt-0 text-[13px] leading-5 break-words whitespace-pre-line">
          <b className="font-semibold">{handle.replace("@", "") || channel.name}</b> {body}
        </p>
      </article>
    );
  }
  // X, Bluesky, Mastodon, Threads share the short-post layout.
  return (
    <article className="rounded-[12px] bg-white p-4 shadow-[var(--sh-o-panel)]">
      <div className="flex gap-3">
        <ChannelAvatar channel={channel} size={40} round />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-[15px] font-bold">{channel.name}</span>
            <span className="text-[15px] text-[#71767b]">{handle ? `${handle} · now` : "now"}</span>
          </div>
          <p className="mt-0.5 text-[15px] leading-5 break-words whitespace-pre-line text-[#0f1419]">{body}</p>
          <div className="mt-3 flex max-w-[360px] justify-between text-[#71767b]">
            <ChatCircle size={17} />
            <Repeat size={17} />
            <Heart size={17} />
            <ShareFat size={17} />
          </div>
        </div>
      </div>
    </article>
  );
}
