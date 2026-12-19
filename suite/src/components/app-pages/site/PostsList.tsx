"use client";

import {
  BookOpen,
  Buildings,
  Check,
  Cube,
  CursorClick,
  EnvelopeOpen,
  EnvelopeSimple,
  Funnel,
  Globe,
  Handshake,
  PencilSimple,
  Plus,
  Star,
  UserPlus,
  X,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatDay, formatNumber, formatPercent, formatRelative, formatTime } from "@/lib/format";
import { NOW } from "@/lib/mock/now";
import { hashString } from "@/lib/mock/random";
import { POSTS, POST_AUTHORS, POST_TAGS, POST_TOTAL, type Post, type PostStatus, type PostTag } from "@/lib/mock/posts";
import { EmptyState, Panel } from "@/components/app/Panel";
import { Button } from "@/components/ui/Button";
import { Seg } from "@/components/ui/Seg";
import { Kbd } from "@/components/ui/parts";
import { useDismiss, useResetOnHide } from "../email/useDismiss";

type View = "all" | "drafts" | "scheduled" | "published";

const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "All" },
  { value: "drafts", label: "Drafts" },
  { value: "scheduled", label: "Scheduled" },
  { value: "published", label: "Published" },
];

const IN_VIEW: Record<View, (s: PostStatus) => boolean> = {
  all: () => true,
  drafts: (s) => s === "draft",
  scheduled: (s) => s === "scheduled",
  published: (s) => s === "published" || s === "failed",
};

/** Ghost colors status only where it asks for action: draft pink, scheduled green, failed red. */
const STATUS: Record<PostStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "text-[#eb629f]" },
  scheduled: { label: "Scheduled", className: "text-[#01b672]" },
  failed: { label: "Failed", className: "text-[#d7352d]" },
  published: { label: "Published", className: "text-[var(--o-ink-3)]" },
};

const TAG_ICONS: Record<PostTag, Icon> = {
  Product: Cube,
  Guides: BookOpen,
  Company: Buildings,
  Newsletter: EnvelopeSimple,
  Customers: Handshake,
};

const THUMBS = [
  "linear-gradient(135deg,#fee9f6,#f6c6e4)",
  "linear-gradient(160deg,#fff3fa 10%,#f2b9dc)",
  "linear-gradient(120deg,#fde3f2,#fbd3ea 45%,#efb0d6)",
  "radial-gradient(120% 120% at 0% 0%,#fff6fb,#f4c0e0)",
  "linear-gradient(200deg,#fbe0f1,#f9eaf4 55%,#f1bddd)",
];

/** Scroll distance over which the large title hands over to the sticky header (Ghost: 80px). */
const HANDOVER = 80;

/**
 * Website posts (SITE_SPEC 7.7): Ghost's large title that hands over to a sticky small title as
 * `#app-scroll` scrolls, saved-view tabs, an `F` filter menu and the posts list.
 */
export function PostsList() {
  const [view, setView] = useState<View>("all");
  const [tag, setTag] = useState<PostTag | null>(null);
  const [author, setAuthor] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [condensed, setCondensed] = useState(false);
  const titleRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const closeFilter = useCallback(() => setFilterOpen(false), []);
  useDismiss(filterOpen, [filterRef], closeFilter);
  useResetOnHide(closeFilter);

  // Large-title handover: the big title fades over the first 40px, the small title fades in once stuck.
  useEffect(() => {
    const scroller = document.getElementById("app-scroll");
    if (!scroller) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const t = Math.min(1, Math.max(0, scroller.scrollTop / HANDOVER));
      titleRef.current?.style.setProperty("--condense", String(t));
      setCondensed(scroller.scrollTop >= HANDOVER / 2);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // F toggles the filter menu (Ghost shortcut), unless typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || !el) return;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable) return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        setFilterOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const rows = POSTS.filter((p) => IN_VIEW[view](p.status) && (!tag || p.tag === tag) && (!author || p.author === author));
  const filtered = view !== "all" || tag || author;
  const count = filtered ? rows.length : POST_TOTAL;

  function clearAll() {
    setView("all");
    setTag(null);
    setAuthor(null);
  }

  return (
    <div className="px-6 pb-8">
      <header
        className={cn(
          "sticky top-0 z-10 -mx-6 flex h-14 items-center gap-3 bg-gradient-to-b from-[var(--o-canvas)] via-[var(--o-canvas)]/70 to-[var(--o-canvas)]/70 px-6 backdrop-blur-md transition-shadow duration-300",
          condensed && "shadow-[inset_0_-1px_0_var(--o-line)]",
        )}
      >
        <p
          aria-hidden={!condensed}
          className={cn(
            "min-w-0 truncate text-[15px] font-semibold transition-opacity ease-out",
            condensed ? "opacity-100 duration-[450ms]" : "opacity-0 duration-150",
          )}
        >
          Posts <span className="ml-0.5 font-normal text-[var(--o-ink-3)] tabular-nums">{count}</span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          <div ref={filterRef} className="group/tip relative">
            <Button
              variant="quiet"
              size="app"
              onClick={() => setFilterOpen((v) => !v)}
              aria-expanded={filterOpen}
              className={cn((tag || author) && "text-[var(--o-ink)]")}
            >
              <Funnel weight={tag || author ? "fill" : "regular"} />
              <span className="hidden sm:inline">Filter</span>
            </Button>
            {!filterOpen && (
              <span
                role="tooltip"
                className="pointer-events-none absolute top-full left-1/2 z-20 mt-2 flex -translate-x-1/2 items-center gap-1.5 rounded-md bg-[#0e1318] px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 transition-opacity delay-300 group-hover/tip:opacity-100"
              >
                Filter posts
                <Kbd className="bg-white/15 text-white shadow-none">F</Kbd>
              </span>
            )}
            {filterOpen && (
              <FilterMenu
                tag={tag}
                author={author}
                onTag={(t) => setTag((cur) => (cur === t ? null : t))}
                onAuthor={(a) => setAuthor((cur) => (cur === a ? null : a))}
              />
            )}
          </div>
          <Seg options={VIEWS} value={view} onChange={setView} ariaLabel="Saved views" className="max-md:hidden" />
          <Button variant="ink" size="app" href="/app/site/editor" className="h-8 rounded-full px-4">
            <Plus weight="bold" />
            New post
          </Button>
        </div>
      </header>

      <div ref={titleRef} className="pt-6 pb-4" style={{ "--condense": 0 } as CSSProperties}>
        <h1
          className="leading-[1.15] font-medium tracking-[-0.03em] text-[var(--o-ink)]"
          style={{ fontSize: "clamp(28px, calc(2.76vw + 6px), 44px)", opacity: "clamp(0, calc(1 - var(--condense) * 2), 1)" }}
        >
          Posts
          <span className="ml-2 align-baseline text-base font-normal tracking-normal text-[var(--o-ink-3)] tabular-nums">{count}</span>
        </h1>
      </div>

      <div className="mb-4 md:hidden">
        <Seg options={VIEWS} value={view} onChange={setView} ariaLabel="Saved views" />
      </div>

      {(tag || author) && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {tag && <FilterChip field="Tag" value={tag} onClear={() => setTag(null)} />}
          {author && <FilterChip field="Author" value={author} onClear={() => setAuthor(null)} />}
        </div>
      )}

      <Panel as="div" className="overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState
            icon={<Funnel />}
            title="No posts match the current filter"
            action={
              <Button variant="raised" size="app" onClick={clearAll}>
                Show all posts
              </Button>
            }
          />
        ) : (
          <ul>
            {rows.map((p, i) => (
              <PostRow key={p.id} post={p} index={i} />
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function dateText(p: Post): string {
  if (p.status === "scheduled") {
    const d = new Date(p.publishedAt);
    const sameDay = d.toDateString() === NOW.toDateString();
    return `${sameDay ? "Today" : formatDay(d)}, ${formatTime(d)}`;
  }
  return formatRelative(p.publishedAt);
}

function PostRow({ post: p, index }: { post: Post; index: number }) {
  const status = STATUS[p.status];
  const TagIcon = TAG_ICONS[p.tag];
  const hasNumbers = p.status === "published" || p.status === "failed";
  return (
    <li
      className="group relative grid animate-enter grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 shadow-[inset_0_-1px_0_var(--o-line)] transition-colors last:shadow-none hover:bg-[#f9f9fa] sm:grid-cols-[100px_minmax(0,1fr)_auto_auto] sm:gap-5"
      style={{ "--stagger": index * 0.35 } as CSSProperties}
    >
      <Link href="/app/site/editor" className="absolute inset-0 outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--o-accent)]">
        <span className="sr-only">Edit {p.title}</span>
      </Link>

      <span
        aria-hidden
        className="grid aspect-[16/10] w-16 place-items-center rounded-[4px] bg-cover sm:w-[100px]"
        style={{ backgroundImage: THUMBS[hashString(p.id) % THUMBS.length] }}
      >
        <TagIcon size={18} weight="duotone" className="text-[#c2298a]/70" />
      </span>

      <div className="min-w-0">
        <h3 className="flex min-w-0 items-center gap-1.5 text-[15px] leading-5 font-semibold text-[var(--o-ink)]">
          {p.featured && <Star size={14} weight="fill" className="shrink-0 text-[#f99c00]" aria-label="Featured" />}
          <span className="truncate">{p.title}</span>
        </h3>
        <p className="mt-1 flex min-w-0 items-center gap-1 overflow-hidden text-xs whitespace-nowrap text-[var(--o-ink-3)]">
          <span className="truncate max-sm:hidden">By {p.author}</span>
          <span aria-hidden className="max-sm:hidden">
            ·
          </span>
          <span className="shrink-0">{dateText(p)}</span>
          <span aria-hidden>·</span>
          <span className={cn("shrink-0 font-medium", status.className)}>{status.label}</span>
          <span className="hidden truncate opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:inline">
            · in {p.tag} · {p.readMinutes} min read
          </span>
        </p>
      </div>

      <div className="hidden gap-6 xl:flex">
        <Metric icon={Globe} label="Visitors" value={hasNumbers && p.visitors !== null ? formatNumber(p.visitors) : null} />
        <Metric icon={EnvelopeOpen} label="Open rate" value={p.openRate !== null ? formatPercent(p.openRate, 0) : null} />
        <Metric icon={CursorClick} label="Clicks" value={hasNumbers && p.clicks !== null ? formatNumber(p.clicks) : null} />
        <Metric icon={UserPlus} label="New members" value={hasNumbers && p.members !== null ? formatNumber(p.members) : null} />
      </div>

      <Link
        href="/app/site/editor"
        aria-label={`Edit ${p.title}`}
        title="Edit"
        tabIndex={-1}
        className="relative z-[1] grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-3)] transition-[background-color,box-shadow,color] duration-150 group-hover:bg-[var(--o-raised)] group-hover:text-[var(--o-ink)] group-hover:shadow-[var(--sh-o-raised)] sm:ms-3"
      >
        <PencilSimple size={16} />
      </Link>
    </li>
  );
}

function Metric({ icon: Glyph, label, value }: { icon: Icon; label: string; value: string | null }) {
  return (
    <span title={label} className="flex min-w-16 items-center gap-1.5 font-mono text-[13px] text-[var(--o-ink)] tabular-nums">
      <Glyph size={14} className="shrink-0 text-[var(--o-ink-3)]" />
      {value ?? <span className="text-[var(--o-ink-4)]">—</span>}
      <span className="sr-only">{label}</span>
    </span>
  );
}

function FilterChip({ field, value, onClear }: { field: string; value: string; onClear: () => void }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white pr-1 pl-2.5 text-[12px] shadow-[inset_0_0_0_1px_var(--o-line-2)]">
      <span className="font-semibold text-[var(--o-accent)]">{field}</span>
      <span className="text-[var(--o-ink-3)]">is</span>
      {value}
      <button
        type="button"
        onClick={onClear}
        aria-label={`Clear ${field.toLowerCase()} filter`}
        className="grid size-5 place-items-center rounded-full text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
      >
        <X size={11} weight="bold" />
      </button>
    </span>
  );
}

function FilterMenu({
  tag,
  author,
  onTag,
  onAuthor,
}: {
  tag: PostTag | null;
  author: string | null;
  onTag: (t: PostTag) => void;
  onAuthor: (a: string) => void;
}) {
  return (
    <div
      role="menu"
      className="absolute top-full right-0 z-20 mt-2 w-56 animate-pop rounded-[12px] bg-[var(--o-float-face)] p-1 shadow-[var(--sh-o-menu)] backdrop-blur-[24px] [--gap:0ms]"
    >
      <MenuGroup label="Tag">
        {POST_TAGS.map((t) => (
          <MenuItem key={t} checked={tag === t} onClick={() => onTag(t)}>
            {t}
          </MenuItem>
        ))}
      </MenuGroup>
      <div className="my-1 h-px bg-[var(--o-line)]" />
      <MenuGroup label="Author">
        {POST_AUTHORS.map((a) => (
          <MenuItem key={a} checked={author === a} onClick={() => onAuthor(a)}>
            {a}
          </MenuItem>
        ))}
      </MenuGroup>
    </div>
  );
}

function MenuGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="px-2 pt-1.5 pb-1 text-[11px] font-medium text-[var(--o-ink-3)]">{label}</p>
      {children}
    </div>
  );
}

function MenuItem({ checked, onClick, children }: { checked: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      onClick={onClick}
      className={cn("relative flex h-8 w-full items-center rounded-[6px] pr-8 pl-2 text-left text-[13px] hover:bg-[var(--o-hover)]", checked && "bg-[var(--o-fill)]")}
    >
      {children}
      {checked && <Check size={14} weight="bold" className="absolute right-2 text-[var(--o-ink)]" />}
    </button>
  );
}
