"use client";

import { Plus, Trash, X } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/parts";
import { POST_SLUG } from "./editor-content";

const FIELD =
  "w-full rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none transition-shadow focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]";

/** Post settings drawer (the editor's sidebar toggle): URL, date, tags, excerpt, authors, featured. */
export function PostSettings({ excerpt, onExcerpt, onClose }: { excerpt: string; onExcerpt: (v: string) => void; onClose: () => void }) {
  const { toast } = useToast();
  const [slug, setSlug] = useState(POST_SLUG);
  const [tags, setTags] = useState(["Product", "Company"]);
  const [featured, setFeatured] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
          <span className="mb-1.5 block text-xs font-medium text-[var(--o-ink-2)]">Post URL</span>
          <input className={cn(FIELD, "h-8 font-mono text-[12px]")} value={slug} onChange={(e) => setSlug(e.target.value.replace(/\s+/g, "-").toLowerCase())} />
          <span className="mt-1.5 block truncate text-xs text-[var(--o-ink-3)]">northwind.studio/blog/{slug}/</span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[var(--o-ink-2)]">Publish date</span>
            <input type="date" className={cn(FIELD, "h-8")} defaultValue="2026-12-17" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-[var(--o-ink-2)]">Time</span>
            <input type="time" className={cn(FIELD, "h-8")} defaultValue="11:20" />
          </label>
        </div>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-[var(--o-ink-2)]">Tags</span>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span key={t} className="inline-flex h-7 items-center gap-1 rounded-full bg-[#fee9f6] pr-1 pl-2.5 text-[12px] font-medium text-[#c2298a]">
                {t}
                <button type="button" aria-label={`Remove ${t}`} onClick={() => setTags((cur) => cur.filter((x) => x !== t))} className="grid size-5 place-items-center rounded-full hover:bg-[#c2298a]/10">
                  <X size={10} weight="bold" />
                </button>
              </span>
            ))}
            {!tags.includes("Guides") && (
              <button type="button" onClick={() => setTags((cur) => [...cur, "Guides"])} className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] text-[var(--o-ink-3)] shadow-[inset_0_0_0_1px_var(--o-line-2)] hover:text-[var(--o-ink)]">
                <Plus size={11} weight="bold" />
                Guides
              </button>
            )}
          </div>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-[var(--o-ink-2)]">Excerpt</span>
          <textarea rows={4} className={cn(FIELD, "resize-none py-2 leading-5")} value={excerpt} onChange={(e) => onExcerpt(e.target.value)} />
        </label>
        <div>
          <span className="mb-1.5 block text-xs font-medium text-[var(--o-ink-2)]">Authors</span>
          <span className="inline-flex h-8 items-center gap-2 rounded-full bg-[var(--o-fill)] pr-3 pl-1 text-[13px]">
            <Avatar name="Ana Ruiz" size={24} />
            Ana Ruiz
          </span>
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-3 text-[13px]">
          Feature this post
          <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="peer sr-only" />
          <span
            aria-hidden
            className={cn(
              "relative h-5 w-9 rounded-full transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-[var(--o-accent)]/30",
              featured ? "bg-[#30a46c]" : "bg-[var(--o-track)]",
            )}
          >
            <span className={cn("absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform", featured && "translate-x-4")} />
          </span>
        </label>
      </div>
      <div className="border-t border-[var(--o-line)] p-3">
        <Button variant="quiet" size="app" className="text-[var(--o-bad)] hover:text-[var(--o-bad)]" onClick={() => toast("Drafts can be deleted from the posts list")}>
          <Trash />
          Delete post
        </Button>
      </div>
    </aside>
  );
}
