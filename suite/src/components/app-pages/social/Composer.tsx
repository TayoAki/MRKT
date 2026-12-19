"use client";

import {
  ArrowCounterClockwise,
  CaretDown,
  ChatCircle,
  Check,
  Globe,
  Heart,
  Image as ImageIcon,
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
  X,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { NOW } from "@/lib/mock/now";
import { DEFAULT_TAG_COLOR, METHODS, NETWORKS, TAGS, type Channel, type Method, type PostState, type TagName } from "@/lib/mock/social";
import { ChannelAvatar, NetworkGlyph } from "./network";
import { addDays, HOURS, isPastSlot, slotLabel, TODAY, WEEKDAYS_SHORT, weekdayIndex } from "./dates";

/* Postiz composer, light (SITE_SPEC 7.12, research/postiz.md §5.3B). */

export type ComposerInit = {
  mode: "create" | "edit";
  postId?: string;
  at: Date;
  channelIds: string[];
  text: string;
  tag?: TagName;
  state?: PostState;
  method?: Method;
};

export type ComposerResult = {
  kind: "schedule" | "draft" | "now" | "update";
  postId?: string;
  channelIds: string[];
  texts: Record<string, string>;
  at: Date;
  tag?: TagName;
};

const count = (s: string) => [...s].length;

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
  onClose,
  onSubmit,
  onDelete,
}: {
  init: ComposerInit;
  channels: Channel[];
  onClose: () => void;
  onSubmit: (r: ComposerResult) => void;
  onDelete: (postId: string) => void;
}) {
  const pickable = channels.filter((c) => c.status !== "disabled" || init.channelIds.includes(c.id));
  const [selected, setSelected] = useState<string[]>(init.channelIds);
  const [tabChoice, setTab] = useState<string>("global");
  const [text, setText] = useState(init.text);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [tag, setTag] = useState<TagName | undefined>(init.tag);
  const [repeat, setRepeat] = useState("Never");
  const [at, setAt] = useState<Date>(init.at);
  const [media, setMedia] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const { open: emojiOpen, setOpen: setEmojiOpen, ref: emojiRef } = usePopover();
  const { open: tagOpen, setOpen: setTagOpen, ref: tagRef } = usePopover();
  const { open: repeatOpen, setOpen: setRepeatOpen, ref: repeatRef } = usePopover();
  const { open: dateOpen, setOpen: setDateOpen, ref: dateRef } = usePopover();

  const published = init.state === "published";
  // A removed channel can't stay the active tab.
  const tab = tabChoice !== "global" && !selected.includes(tabChoice) ? "global" : tabChoice;
  const selChannels = selected.map((id) => channels.find((c) => c.id === id)!).filter(Boolean);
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

  const limits = selChannels.map((c) => ({ c, n: count(textFor(c.id)), limit: NETWORKS[c.network].limit }));
  const shown = activeChannel
    ? limits.find((l) => l.c.id === activeChannel.id)
    : limits.length
      ? limits.reduce((a, b) => (b.limit < a.limit ? b : a))
      : null;
  const anyOver = limits.some((l) => l.n > l.limit);
  const tightest = limits.length ? Math.min(...limits.map((l) => l.limit)) : null;

  const previewChannel: Channel | null = activeChannel ?? selChannels.find((c) => c.network === "linkedin") ?? selChannels[0] ?? null;

  const submit = (kind: ComposerResult["kind"]) => {
    const texts: Record<string, string> = {};
    for (const c of selChannels) texts[c.id] = textFor(c.id);
    onSubmit({ kind, postId: init.postId, channelIds: selected, texts, at: kind === "now" ? NOW : at, tag });
  };

  const noChannel = selected.length === 0;
  const empty = text.trim() === "" && Object.values(overrides).every((v) => v.trim() === "");

  const dayOptions = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(TODAY, i)), []);
  const timeOptions = [8, 9, 10, 12, 15, 17, 19];

  return (
    <div className="fixed inset-0 z-50 p-3 sm:p-10" role="dialog" aria-modal="true" aria-label={init.mode === "edit" ? "Edit post" : "Create post"}>
      <div className="absolute inset-0 animate-fade-in bg-[var(--o-scrim)] backdrop-blur-[6px] backdrop-saturate-[1.2]" onClick={onClose} aria-hidden />
      <div className="relative mx-auto flex h-full max-w-[1200px] animate-pop flex-col overflow-hidden rounded-[20px] bg-white text-[var(--o-ink)] shadow-[var(--sh-o-menu)]">
        <div className="flex min-h-0 flex-1">
          {/* Editor column */}
          <section className="flex min-w-0 flex-1 flex-col border-r border-[var(--o-line)]">
            <header className="flex h-[65px] shrink-0 items-center gap-3 border-b border-[var(--o-line)] px-5 text-[20px] font-semibold">
              {init.mode === "edit" ? (published ? "Published post" : "Edit post") : "Create post"}
              {init.mode === "edit" && init.method && (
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
                      title={`${c.name} · ${NETWORKS[c.network].label}`}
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
              {selChannels.some((c) => c.status === "reconnect") && (
                <p className="-mt-2 px-5 pb-3 text-xs text-[#c0362c]">
                  {selChannels.find((c) => c.status === "reconnect")!.name} needs reconnecting before this post can go out.
                </p>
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

              {media && (
                <div className="mx-5 mb-3 flex items-center gap-3 rounded-[10px] bg-[var(--o-fill)] p-2 pr-3 text-[13px]">
                  <span className="h-10 w-14 rounded-[6px] bg-[linear-gradient(135deg,#8e4ec6,#d6409f)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">launch-visual.png</span>
                    <span className="text-xs text-[var(--o-ink-3)]">1200 × 675 · 184 KB</span>
                  </span>
                  <button type="button" onClick={() => setMedia(false)} aria-label="Remove image" className="grid size-7 place-items-center rounded-[6px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
                    <X size={14} />
                  </button>
                </div>
              )}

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
                <ToolButton label="Link" onClick={() => transform((s) => s, " https://northwind.studio/blog")}>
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
                <ToolButton label={media ? "Remove image" : "Add image"} active={media} onClick={() => setMedia((m) => !m)}>
                  <ImageIcon size={16} />
                </ToolButton>
                <ToolButton
                  label="Shorten to fit every channel"
                  onClick={() => {
                    if (tightest === null || count(value) <= tightest) return;
                    const chars = [...value];
                    setValue(chars.slice(0, tightest - 1).join("").trimEnd() + "…");
                  }}
                >
                  <Sparkle size={16} weight="fill" className="text-[#d6409f]" />
                </ToolButton>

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
                <Preview channel={previewChannel} text={textFor(previewChannel.id)} media={media} />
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
              <i className="size-2.5 rounded-full" style={{ background: tag ? TAGS[tag] : DEFAULT_TAG_COLOR }} />
              {tag ?? "No tag"}
              <CaretDown size={12} className="text-[var(--o-ink-3)]" />
            </button>
            {tagOpen && (
              <div className={cn(menuPanel, "bottom-12 left-0 w-44")}>
                {(Object.keys(TAGS) as TagName[]).map((t) => (
                  <button key={t} type="button" className={menuItem} onClick={() => (setTag(t), setTagOpen(false))}>
                    <i className="size-2.5 rounded-full" style={{ background: TAGS[t] }} />
                    {t}
                    {tag === t && <Check size={14} className="ml-auto text-[var(--o-accent)]" />}
                  </button>
                ))}
                <button type="button" className={menuItem} onClick={() => (setTag(undefined), setTagOpen(false))}>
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
              Repeat: {repeat.toLowerCase()}
            </button>
            {repeatOpen && (
              <div className={cn(menuPanel, "bottom-12 left-0 w-44")}>
                {["Never", "Every day", "Every week", "Every month"].map((r) => (
                  <button key={r} type="button" className={menuItem} onClick={() => (setRepeat(r), setRepeatOpen(false))}>
                    {r}
                    {repeat === r && <Check size={14} className="ml-auto text-[var(--o-accent)]" />}
                  </button>
                ))}
              </div>
            )}
          </div>
          {init.mode === "edit" && init.postId && (
            <button type="button" onClick={() => onDelete(init.postId!)} className="flex h-11 items-center gap-1.5 rounded-[8px] px-3 text-[15px] font-semibold text-[#e5484d] hover:bg-[rgba(229,72,77,.08)]">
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
                <div className={cn(menuPanel, "right-0 bottom-12 w-[300px] p-3")}>
                  <div className="mb-1.5 text-xs text-[var(--o-ink-3)]">Day</div>
                  <div className="grid grid-cols-7 gap-1">
                    {dayOptions.map((d) => {
                      const on = d.toDateString() === new Date(at.getFullYear(), at.getMonth(), at.getDate()).toDateString();
                      return (
                        <button
                          key={d.toDateString()}
                          type="button"
                          onClick={() => {
                            let h = at.getHours();
                            if (isPastSlot(d, h)) h = Math.min(21, NOW.getHours() + 1);
                            setAt(new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, isPastSlot(d, at.getHours()) ? 0 : at.getMinutes()));
                          }}
                          className={cn(
                            "flex h-12 flex-col items-center justify-center rounded-[8px] text-[11px] font-medium",
                            on ? "bg-[#171717] text-white" : "bg-[var(--o-fill)] text-[var(--o-ink-2)] hover:bg-[rgba(20,36,52,.08)]",
                          )}
                        >
                          {WEEKDAYS_SHORT[weekdayIndex(d)]}
                          <span className="text-[14px] font-semibold tabular-nums">{d.getDate()}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 mb-1.5 text-xs text-[var(--o-ink-3)]">Time</div>
                  <div className="flex flex-wrap gap-1">
                    {timeOptions.map((h) => {
                      const past = isPastSlot(at, h);
                      const on = at.getHours() === h && at.getMinutes() === 0;
                      return (
                        <button
                          key={h}
                          type="button"
                          disabled={past}
                          onClick={() => setAt(new Date(at.getFullYear(), at.getMonth(), at.getDate(), h))}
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
                  <p className="mt-3 text-xs text-[var(--o-ink-3)]">Slots run {HOURS[0]}:00 – {HOURS[HOURS.length - 1]}:00, in your time zone.</p>
                </div>
              )}
            </div>

            {!published && (
              <button
                type="button"
                disabled={noChannel || empty}
                onClick={() => submit("draft")}
                className="hidden h-11 rounded-[8px] bg-[var(--o-fill)] px-5 text-[15px] font-semibold transition-[background-color,scale] duration-150 hover:bg-[rgba(20,36,52,.08)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 sm:block"
              >
                Save as draft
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
                  disabled={noChannel || empty || anyOver}
                  onClick={() => submit(init.mode === "edit" ? "update" : "schedule")}
                  title={anyOver ? "The text is over a channel's limit" : undefined}
                  className="flex-1 rounded-l-[8px] px-5 text-[15px] font-semibold transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:text-white/60 disabled:hover:bg-transparent"
                >
                  {noChannel ? "Select a channel above" : init.mode === "edit" ? "Update" : "Add to calendar"}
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
                          disabled={empty || anyOver}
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

function Media({ square }: { square?: boolean }) {
  return (
    <div
      className={cn(
        "grid place-items-center bg-[linear-gradient(135deg,#8e4ec6,#d6409f_60%,#f76a15)] text-[13px] font-semibold text-white/90",
        square ? "aspect-square" : "aspect-[16/9]",
      )}
    >
      launch-visual.png
    </div>
  );
}

function Preview({ channel, text, media }: { channel: Channel; text: string; media: boolean }) {
  const body = text.trim() ? text : "Your post will appear here.";
  if (channel.network === "linkedin") {
    return (
      <article className="overflow-hidden rounded-[12px] bg-white shadow-[var(--sh-o-panel)]">
        <div className="flex gap-3 p-4 pb-3">
          <ChannelAvatar channel={channel} size={48} radius={channel.group === "Northwind" ? 8 : 24} />
          <div className="min-w-0">
            <div className="text-[14px] font-semibold">{channel.name}</div>
            <div className="truncate text-[12px] text-[#666]">{channel.headline}</div>
            <div className="flex items-center gap-1 text-[12px] text-[#666]">
              1h · <Globe size={11} />
            </div>
          </div>
        </div>
        <p className="px-4 pb-3 text-[14px] leading-5 break-words whitespace-pre-line text-[#191919]">{body}</p>
        {media && <Media />}
        <div className="mx-4 flex items-center gap-1 py-2 text-[12px] text-[#666]">
          <span className="flex -space-x-1">
            <span className="grid size-4 place-items-center rounded-full bg-[#378fe9] ring-2 ring-white">
              <ThumbsUp size={9} weight="fill" className="text-white" />
            </span>
            <span className="grid size-4 place-items-center rounded-full bg-[#df704d] ring-2 ring-white">
              <Sparkle size={9} weight="fill" className="text-white" />
            </span>
          </span>
        </div>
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
          <span className="text-[13px] font-semibold">{channel.handle.replace("@", "")}</span>
        </div>
        <Media square />
        <p className="p-3 text-[13px] leading-5 break-words whitespace-pre-line">
          <b className="font-semibold">{channel.handle.replace("@", "")}</b> {body}
        </p>
      </article>
    );
  }
  // X and the other short-form networks share the post layout.
  return (
    <article className="rounded-[12px] bg-white p-4 shadow-[var(--sh-o-panel)]">
      <div className="flex gap-3">
        <ChannelAvatar channel={channel} size={40} round />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-[15px] font-bold">{channel.name}</span>
            <span className="text-[15px] text-[#71767b]">{channel.handle} · 1h</span>
          </div>
          <p className="mt-0.5 text-[15px] leading-5 break-words whitespace-pre-line text-[#0f1419]">{body}</p>
          {media && (
            <div className="mt-3 overflow-hidden rounded-[16px] border border-[#cfd9de]">
              <Media />
            </div>
          )}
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
