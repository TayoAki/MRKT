"use client";

import { ArrowSquareOut, Check, CircleNotch, Plus, Sparkle, Trash, X } from "@phosphor-icons/react";
import { useEffect, useMemo, useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { dateTimeLabel, zonedParts } from "@/lib/datetime";
import { useWorkspace } from "@/components/app/AppShell";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/parts";
import { deletePostAction, suggestExcerpt, suggestTitles } from "@/app/app/site/actions";
import { ConfirmDialog } from "./ConfirmDialog";
import { COVER_GRADIENTS, normalizeCover, slugify, type PostStatus } from "./post-meta";

const FIELD =
  "w-full rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none transition-shadow placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]";
const LABEL = "mb-1.5 block text-xs font-medium text-[var(--o-ink-2)]";
const SPARKLE_BTN =
  "inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium text-[#c2298a] transition-colors hover:bg-[#fee9f6] disabled:opacity-60";

const pad = (n: number) => String(n).padStart(2, "0");

/** Post settings drawer (the editor's sidebar toggle): URL, date, tag, excerpt, title ideas, feature image, author, featured. */
export function PostSettings(props: {
  postId: string | null;
  status: PostStatus | "new";
  title: string;
  bodyHtml: () => string;
  slug: string;
  onSlug: (v: string) => void;
  domain: string;
  publishedAt: Date | null;
  onPublishedAt: (v: { date: string; time: string }) => void;
  tag: string | null;
  tags: string[];
  onTag: (v: string | null) => void;
  excerpt: string;
  onExcerpt: (v: string) => void;
  onTitle: (v: string) => void;
  authorName: string;
  onAuthor: (v: string) => void;
  featured: boolean;
  onFeatured: (v: boolean) => void;
  cover: string | null;
  onCover: (v: string | null) => void;
  liveUrl: string | null;
  onDeleted: () => void;
  onClose: () => void;
}) {
  const { postId, status, onClose } = props;
  const { toast } = useToast();
  const { workspace } = useWorkspace();
  const tz = workspace.timezone;
  const [excerptPending, startExcerpt] = useTransition();
  const [titlesPending, startTitles] = useTransition();
  const [deleting, startDelete] = useTransition();
  const [titles, setTitles] = useState<string[] | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [newTag, setNewTag] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState(props.cover && !props.cover.includes("gradient(") ? props.cover : "");

  const published = useMemo(() => {
    if (!props.publishedAt) return null;
    const p = zonedParts(props.publishedAt, tz);
    return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
  }, [props.publishedAt, tz]);
  const [date, setDate] = useState(published?.date ?? "");
  const [time, setTime] = useState(published?.time ?? "");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !confirm && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, confirm]);

  const allTags = props.tag && !props.tags.includes(props.tag) ? [...props.tags, props.tag] : props.tags;

  function excerptFromAi() {
    startExcerpt(async () => {
      const res = await suggestExcerpt({ title: props.title, html: props.bodyHtml() });
      if ("error" in res) toast(res.error);
      else {
        props.onExcerpt(res.text);
        toast("Excerpt suggested");
      }
    });
  }

  function titlesFromAi() {
    startTitles(async () => {
      const res = await suggestTitles({ title: props.title, html: props.bodyHtml() });
      if ("error" in res) toast(res.error);
      else setTitles(res.titles);
    });
  }

  function remove() {
    if (!postId) {
      props.onDeleted();
      return;
    }
    startDelete(async () => {
      const res = await deletePostAction(postId);
      if ("error" in res) {
        toast(res.error);
        return;
      }
      setConfirm(false);
      toast("Post deleted");
      props.onDeleted();
    });
  }

  function setPublishDate(d: string, t: string) {
    setDate(d);
    setTime(t);
    if (d && t) props.onPublishedAt({ date: d, time: t });
  }

  return (
    <aside
      aria-label="Post settings"
      className="fixed inset-y-2 right-2 z-40 flex w-[360px] max-w-[calc(100vw-16px)] animate-slide-in-right flex-col overflow-hidden rounded-[14px] bg-white shadow-side"
    >
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-[var(--o-line)] px-5">
        <h2 className="text-[15px] font-semibold">Post settings</h2>
        <button type="button" onClick={onClose} aria-label="Close settings" className="ml-auto grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
          <X size={16} />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
        <label className="block">
          <span className={LABEL}>Post URL</span>
          <input
            className={cn(FIELD, "h-8 font-mono text-[12px]")}
            value={props.slug}
            spellCheck={false}
            onChange={(e) => props.onSlug(e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, ""))}
            onBlur={(e) => props.onSlug(slugify(e.target.value) || "untitled")}
          />
          <span className="mt-1.5 flex items-center gap-1 text-xs text-[var(--o-ink-3)]">
            <span className="truncate">
              {props.domain}/blog/{props.slug}/
            </span>
            {props.liveUrl && (
              <a href={props.liveUrl} target="_blank" rel="noreferrer" aria-label="Open the post page" className="shrink-0 rounded p-0.5 hover:text-[var(--o-ink)]">
                <ArrowSquareOut size={12} />
              </a>
            )}
          </span>
        </label>

        {status === "published" && (
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className={LABEL}>Publish date</span>
              <input type="date" className={cn(FIELD, "h-8")} value={date} onChange={(e) => setPublishDate(e.target.value, time)} />
            </label>
            <label className="block">
              <span className={LABEL}>Time</span>
              <input type="time" className={cn(FIELD, "h-8")} value={time} onChange={(e) => setPublishDate(date, e.target.value)} />
            </label>
          </div>
        )}

        <div>
          <span className={LABEL}>Tag</span>
          <div className="flex flex-wrap gap-1.5">
            {allTags.map((t) => {
              const on = props.tag === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => props.onTag(on ? null : t)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium transition-colors",
                    on ? "bg-[#fee9f6] text-[#c2298a]" : "text-[var(--o-ink-3)] shadow-[inset_0_0_0_1px_var(--o-line-2)] hover:text-[var(--o-ink)]",
                  )}
                >
                  {on && <Check size={11} weight="bold" />}
                  {t}
                </button>
              );
            })}
            {newTag === null ? (
              <button
                type="button"
                onClick={() => setNewTag("")}
                className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] text-[var(--o-ink-3)] shadow-[inset_0_0_0_1px_var(--o-line-2)] hover:text-[var(--o-ink)]"
              >
                <Plus size={11} weight="bold" />
                New tag
              </button>
            ) : (
              <form
                className="flex items-center"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = newTag.replace(/\s+/g, " ").trim().slice(0, 40);
                  if (v) props.onTag(v);
                  setNewTag(null);
                }}
              >
                <input
                  autoFocus
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onBlur={(e) => {
                    const v = e.target.value.replace(/\s+/g, " ").trim().slice(0, 40);
                    if (v) props.onTag(v);
                    setNewTag(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      setNewTag(null);
                    }
                  }}
                  placeholder="Tag name"
                  aria-label="New tag"
                  className={cn(FIELD, "h-7 w-28 rounded-full text-[12px]")}
                />
              </form>
            )}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="post-excerpt" className="text-xs font-medium text-[var(--o-ink-2)]">
              Excerpt
            </label>
            <button type="button" onClick={excerptFromAi} disabled={excerptPending} className={SPARKLE_BTN}>
              {excerptPending ? <CircleNotch size={12} className="animate-spin" /> : <Sparkle size={12} weight="fill" />}
              {excerptPending ? "Writing…" : "Suggest"}
            </button>
          </div>
          <textarea id="post-excerpt" rows={4} className={cn(FIELD, "resize-none py-2 leading-5")} value={props.excerpt} onChange={(e) => props.onExcerpt(e.target.value)} />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--o-ink-2)]">Title ideas</span>
            <button type="button" onClick={titlesFromAi} disabled={titlesPending} className={SPARKLE_BTN}>
              {titlesPending ? <CircleNotch size={12} className="animate-spin" /> : <Sparkle size={12} weight="fill" />}
              {titlesPending ? "Thinking…" : titles ? "More" : "Suggest titles"}
            </button>
          </div>
          {titles ? (
            <ul className="space-y-1">
              {titles.map((t) => (
                <li key={t}>
                  <button
                    type="button"
                    onClick={() => {
                      props.onTitle(t);
                      toast("Title updated");
                    }}
                    className="w-full rounded-[8px] px-2.5 py-1.5 text-left text-[13px] leading-5 text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line)] transition-colors hover:bg-[var(--o-hover)]"
                  >
                    {t}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[var(--o-ink-3)]">Alternative titles written from your draft.</p>
          )}
        </div>

        <div>
          <span className={LABEL}>Feature image</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {COVER_GRADIENTS.map((g) => (
              <button
                key={g}
                type="button"
                aria-label="Use this gradient"
                aria-pressed={props.cover === g}
                onClick={() => {
                  props.onCover(g);
                  setImageUrl("");
                }}
                className={cn(
                  "h-8 w-11 rounded-[6px] shadow-[inset_0_0_0_1px_var(--o-line)] transition-shadow",
                  props.cover === g && "shadow-[0_0_0_2px_var(--o-accent)]",
                )}
                style={{ backgroundImage: g }}
              />
            ))}
            {props.cover && (
              <button
                type="button"
                onClick={() => {
                  props.onCover(null);
                  setImageUrl("");
                }}
                className="ml-auto text-xs text-[var(--o-ink-3)] hover:text-[var(--o-ink)]"
              >
                Remove
              </button>
            )}
          </div>
          <input
            type="url"
            value={imageUrl}
            placeholder="Or paste an image URL"
            aria-label="Feature image URL"
            onChange={(e) => {
              setImageUrl(e.target.value);
              const v = normalizeCover(e.target.value);
              if (v && !v.includes("gradient(")) props.onCover(v);
            }}
            className={cn(FIELD, "mt-2 h-8")}
          />
        </div>

        <label className="block">
          <span className={LABEL}>Author</span>
          <span className="relative flex items-center">
            <Avatar name={props.authorName || "?"} size={20} className="pointer-events-none absolute left-1.5" />
            <input className={cn(FIELD, "h-8 pl-8")} value={props.authorName} maxLength={80} onChange={(e) => props.onAuthor(e.target.value)} />
          </span>
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-3 text-[13px]">
          Feature this post
          <input type="checkbox" checked={props.featured} onChange={(e) => props.onFeatured(e.target.checked)} className="peer sr-only" />
          <span
            aria-hidden
            className={cn(
              "relative h-5 w-9 rounded-full transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-[var(--o-accent)]/30",
              props.featured ? "bg-[#30a46c]" : "bg-[var(--o-track)]",
            )}
          >
            <span className={cn("absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform", props.featured && "translate-x-4")} />
          </span>
        </label>
        <p className="-mt-3 text-xs text-[var(--o-ink-3)]">Featured posts lead the blog’s front page.</p>
      </div>
      <div className="border-t border-[var(--o-line)] p-3">
        <Button variant="quiet" size="app" className="text-[var(--o-bad)] hover:text-[var(--o-bad)]" onClick={() => (postId ? setConfirm(true) : remove())}>
          <Trash />
          {postId ? "Delete post" : "Discard draft"}
        </Button>
      </div>

      {confirm && (
        <ConfirmDialog title="Delete this post?" confirmLabel="Delete post" danger pending={deleting} onConfirm={remove} onCancel={() => setConfirm(false)}>
          <b className="font-semibold text-[var(--o-ink)]">{props.title || "Untitled"}</b> will be deleted for good
          {status === "published" ? " and taken off your blog" : status === "scheduled" ? " and won’t be published" : ""}. This can’t be undone.
          {props.publishedAt && status === "published" && <span className="mt-1 block text-xs text-[var(--o-ink-3)]">Published {dateTimeLabel(props.publishedAt, tz)}</span>}
        </ConfirmDialog>
      )}
    </aside>
  );
}
