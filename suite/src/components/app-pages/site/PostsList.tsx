"use client";

import {
  ArrowSquareOut,
  BookOpen,
  Buildings,
  Check,
  CircleNotch,
  Copy,
  Cube,
  CursorClick,
  DotsThree,
  EnvelopeOpen,
  EnvelopeSimple,
  Funnel,
  Globe,
  Handshake,
  MagnifyingGlass,
  NotePencil,
  PencilSimple,
  Plus,
  Star,
  Tag as TagGlyph,
  Trash,
  UserPlus,
  X,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useOptimistic, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { dayKey, dayLabel, timeLabel } from "@/lib/datetime";
import { formatNumber, formatPercent } from "@/lib/format";
import { hashString } from "@/lib/mock/random";
import { useWorkspace } from "@/components/app/AppShell";
import { EmptyState, Panel } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Seg } from "@/components/ui/Seg";
import { TimeAgo } from "@/components/ui/TimeAgo";
import { Kbd } from "@/components/ui/parts";
import { deletePostAction, duplicatePostAction, featurePost, unpublishPost, unschedulePost } from "@/app/app/site/actions";
import { useDismiss, useResetOnHide } from "../email/useDismiss";
import { ConfirmDialog } from "./ConfirmDialog";
import { coverStyle, type PostStatus } from "./post-meta";
import type { PostFilters, PostListData, PostListItem, PostView } from "./types";

const VIEWS: { value: PostView; label: string }[] = [
  { value: "all", label: "All" },
  { value: "drafts", label: "Drafts" },
  { value: "scheduled", label: "Scheduled" },
  { value: "published", label: "Published" },
];

/** Ghost colors status only where it asks for action: draft pink, scheduled green. */
const STATUS: Record<PostStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "text-[#eb629f]" },
  scheduled: { label: "Scheduled", className: "text-[#01b672]" },
  published: { label: "Published", className: "text-[var(--o-ink-3)]" },
};

const TAG_ICONS: Record<string, Icon> = {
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
const PAGE = 20;

/**
 * Website posts (SITE_SPEC 7.7): Ghost's large title that hands over to a sticky small title as
 * `#app-scroll` scrolls, saved-view tabs, search, an `F` filter menu and the posts list with live
 * metrics. Filters live in the URL; the server does the filtering and paging.
 */
export function PostsList({ data }: { data: PostListData }) {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const { filters } = data;
  // Optimistic copies of the URL state so tabs and chips respond before the server does.
  const [view, setView] = useOptimistic(filters.view);
  const [tag, setTag] = useOptimistic(filters.tag);
  const [author, setAuthor] = useOptimistic(filters.author);
  const [query, setQuery] = useState(filters.q);
  const [filterOpen, setFilterOpen] = useState(false);
  const [condensed, setCondensed] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<PostListItem | null>(null);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeFilter = useCallback(() => setFilterOpen(false), []);
  useDismiss(filterOpen, [filterRef], closeFilter);
  useResetOnHide(() => {
    setFilterOpen(false);
    setMenuFor(null);
    setConfirm(null);
  });

  /** Writes filters to the URL (the server re-renders the list). */
  const navigate = useCallback(
    (patch: Partial<PostFilters> & { limit?: number }, optimistic?: () => void) => {
      const next = { ...filters, ...patch };
      const params = new URLSearchParams();
      if (next.view !== "all") params.set("view", next.view);
      if (next.tag) params.set("tag", next.tag);
      if (next.author) params.set("author", next.author);
      if (next.q) params.set("q", next.q);
      if (patch.limit && patch.limit > PAGE) params.set("limit", String(patch.limit));
      const qs = params.toString();
      startTransition(() => {
        optimistic?.();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [filters, pathname, router],
  );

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

  // F toggles the filter menu (Ghost shortcut) and / focuses search, unless typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || !el) return;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable) return;
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        setFilterOpen((v) => !v);
      } else if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => () => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
  }, []);

  function onSearch(value: string) {
    setQuery(value);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => navigate({ q: value.trim() }), 300);
  }

  const filtered = filters.view !== "all" || Boolean(filters.tag || filters.author || filters.q);
  const count = filtered ? data.matching : data.total;
  const hasMore = data.rows.length < data.matching;

  function clearAll() {
    setQuery("");
    navigate({ view: "all", tag: null, author: null, q: "" }, () => {
      setView("all");
      setTag(null);
      setAuthor(null);
    });
  }

  /** Runs a row action with a toast; the action refreshes the list. */
  function rowAction(run: () => Promise<{ ok: true } | { error: string }>, success: string) {
    setMenuFor(null);
    startTransition(async () => {
      const res = await run();
      toast("error" in res ? res.error : success);
    });
  }

  function duplicate(p: PostListItem) {
    setMenuFor(null);
    startTransition(async () => {
      const res = await duplicatePostAction(p.id);
      if ("error" in res) {
        toast(res.error);
        return;
      }
      toast("Post duplicated");
    });
  }

  function remove(p: PostListItem) {
    setBusy(true);
    startTransition(async () => {
      const res = await deletePostAction(p.id);
      setBusy(false);
      setConfirm(null);
      toast("error" in res ? res.error : "Post deleted");
    });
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
          Posts <span className="ml-0.5 font-normal text-[var(--o-ink-3)] tabular-nums">{formatNumber(count)}</span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          <label className="relative hidden items-center lg:flex">
            <MagnifyingGlass size={14} className="pointer-events-none absolute left-2.5 text-[var(--o-ink-3)]" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => onSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && query) {
                  e.preventDefault();
                  onSearch("");
                }
              }}
              placeholder="Search posts"
              aria-label="Search posts"
              className="h-8 w-48 rounded-[9px] bg-[var(--o-field)] pr-7 pl-8 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none transition-[box-shadow,width] duration-200 placeholder:text-[var(--o-ink-4)] focus:w-60 focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)] [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => onSearch("")}
                aria-label="Clear search"
                className="absolute right-1.5 grid size-5 place-items-center rounded-full text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]"
              >
                <X size={11} weight="bold" />
              </button>
            ) : (
              <Kbd className="pointer-events-none absolute right-2">/</Kbd>
            )}
          </label>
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
                tags={data.tags}
                authors={data.authors}
                tag={tag}
                author={author}
                onTag={(t) => {
                  const next = tag === t ? null : t;
                  navigate({ tag: next }, () => setTag(next));
                }}
                onAuthor={(a) => {
                  const next = author === a ? null : a;
                  navigate({ author: next }, () => setAuthor(next));
                }}
              />
            )}
          </div>
          <Seg
            options={VIEWS}
            value={view}
            onChange={(v) => navigate({ view: v }, () => setView(v))}
            ariaLabel="Saved views"
            className="max-md:hidden"
          />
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
          <span className="ml-2 align-baseline text-base font-normal tracking-normal text-[var(--o-ink-3)] tabular-nums">{formatNumber(count)}</span>
        </h1>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 lg:hidden">
        <Seg options={VIEWS} value={view} onChange={(v) => navigate({ view: v }, () => setView(v))} ariaLabel="Saved views" className="md:hidden" />
        <label className="relative flex min-w-[180px] flex-1 items-center">
          <MagnifyingGlass size={14} className="pointer-events-none absolute left-2.5 text-[var(--o-ink-3)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="Search posts"
            aria-label="Search posts"
            className="h-8 w-full rounded-[9px] bg-[var(--o-field)] pr-2.5 pl-8 text-[13px] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]"
          />
        </label>
      </div>

      {(tag || author || filters.q) && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {tag && <FilterChip field="Tag" value={tag} onClear={() => navigate({ tag: null }, () => setTag(null))} />}
          {author && <FilterChip field="Author" value={author} onClear={() => navigate({ author: null }, () => setAuthor(null))} />}
          {filters.q && (
            <FilterChip
              field="Search"
              verb="has"
              value={`“${filters.q}”`}
              onClear={() => {
                setQuery("");
                navigate({ q: "" });
              }}
            />
          )}
        </div>
      )}

      <Panel as="div" className={cn("transition-opacity duration-200", pending && "opacity-70")}>
        {data.rows.length === 0 ? (
          data.total === 0 ? (
            <EmptyState
              icon={<NotePencil />}
              title="No posts yet"
              action={
                <Button variant="ink" size="app" href="/app/site/editor" className="rounded-full px-4">
                  <Plus weight="bold" />
                  Write your first post
                </Button>
              }
            >
              Posts you publish appear on your blog, can go out as a newsletter and get announced on your social channels.
            </EmptyState>
          ) : (
            <EmptyState
              icon={<Funnel />}
              title="No posts match the current filter"
              action={
                <Button variant="raised" size="app" onClick={clearAll}>
                  Show all posts
                </Button>
              }
            />
          )
        ) : (
          <ul>
            {data.rows.map((p, i) => (
              <PostRow
                key={p.id}
                post={p}
                index={i}
                menuOpen={menuFor === p.id}
                onMenu={(open) => setMenuFor(open ? p.id : null)}
                onDuplicate={() => duplicate(p)}
                onFeature={() => rowAction(() => featurePost(p.id, !p.featured), p.featured ? "Removed from featured" : "Post featured")}
                onUnpublish={() => rowAction(() => unpublishPost(p.id), "Post unpublished")}
                onUnschedule={() => rowAction(() => unschedulePost(p.id), "Post unscheduled")}
                onDelete={() => {
                  setMenuFor(null);
                  setConfirm(p);
                }}
              />
            ))}
          </ul>
        )}
      </Panel>

      {hasMore && (
        <div className="mt-4 flex justify-center">
          <Button variant="raised" size="app" disabled={pending} onClick={() => navigate({ limit: data.limit + PAGE })}>
            {pending && <CircleNotch className="animate-spin" />}
            Load more
            <span className="text-[var(--o-ink-3)] tabular-nums">{formatNumber(data.matching - data.rows.length)}</span>
          </Button>
        </div>
      )}

      {confirm && (
        <ConfirmDialog
          title="Delete this post?"
          confirmLabel="Delete post"
          danger
          pending={busy}
          onConfirm={() => remove(confirm)}
          onCancel={() => setConfirm(null)}
        >
          <b className="font-semibold text-[var(--o-ink)]">{confirm.title || "Untitled"}</b> will be deleted for good
          {confirm.status === "published" ? " and taken off your blog" : ""}. This can’t be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}

function DateText({ post: p }: { post: PostListItem }) {
  const { workspace } = useWorkspace();
  const tz = workspace.timezone;
  if (p.status === "scheduled" && p.scheduledAt) {
    const sameDay = dayKey(p.scheduledAt, tz) === dayKey(new Date(), tz);
    return (
      <span suppressHydrationWarning>
        {sameDay ? "Today" : dayLabel(p.scheduledAt, tz)}, {timeLabel(p.scheduledAt, tz)}
      </span>
    );
  }
  const date = p.status === "published" && p.publishedAt ? p.publishedAt : p.updatedAt;
  // Remount when the date changes so TimeAgo measures from a fresh "now" (rows update in place after actions).
  return <TimeAgo key={new Date(date).getTime()} date={date} />;
}

function PostRow({
  post: p,
  index,
  menuOpen,
  onMenu,
  onDuplicate,
  onFeature,
  onUnpublish,
  onUnschedule,
  onDelete,
}: {
  post: PostListItem;
  index: number;
  menuOpen: boolean;
  onMenu: (open: boolean) => void;
  onDuplicate: () => void;
  onFeature: () => void;
  onUnpublish: () => void;
  onUnschedule: () => void;
  onDelete: () => void;
}) {
  const status = STATUS[p.status];
  const TagIcon = (p.tag && TAG_ICONS[p.tag]) || TagGlyph;
  const cover = coverStyle(p.cover);
  const isImage = Boolean(p.cover && !p.cover.includes("gradient("));
  const editHref = `/app/site/editor?id=${p.id}`;
  const menuRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => onMenu(false), [onMenu]);
  useDismiss(menuOpen, [menuRef], close);

  return (
    <li
      className={cn(
        "group relative grid animate-enter grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 shadow-[inset_0_-1px_0_var(--o-line)] transition-colors first:rounded-t-[14px] last:rounded-b-[14px] last:shadow-none hover:bg-[#f9f9fa] sm:grid-cols-[100px_minmax(0,1fr)_auto_auto] sm:gap-5",
        menuOpen && "z-[2] bg-[#f9f9fa]",
      )}
      style={{ "--stagger": Math.min(index, 12) * 0.35 } as CSSProperties}
    >
      <Link href={editHref} className="absolute inset-0 rounded-[inherit] outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--o-accent)]">
        <span className="sr-only">Edit {p.title || "Untitled"}</span>
      </Link>

      <span
        aria-hidden
        className="grid aspect-[16/10] w-16 place-items-center rounded-[4px] bg-cover bg-center sm:w-[100px]"
        style={cover ?? { backgroundImage: THUMBS[hashString(p.id) % THUMBS.length] }}
      >
        {!isImage && <TagIcon size={18} weight="duotone" className="text-[#c2298a]/70" />}
      </span>

      <div className="min-w-0">
        <h3 className="flex min-w-0 items-center gap-1.5 text-[15px] leading-5 font-semibold text-[var(--o-ink)]">
          {p.featured && <Star size={14} weight="fill" className="shrink-0 text-[#f99c00]" aria-label="Featured" />}
          <span className={cn("truncate", !p.title && "text-[var(--o-ink-3)]")}>{p.title || "Untitled"}</span>
        </h3>
        <p className="mt-1 flex min-w-0 items-center gap-1 overflow-hidden text-xs whitespace-nowrap text-[var(--o-ink-3)]">
          {p.authorName && (
            <>
              <span className="truncate max-sm:hidden">By {p.authorName}</span>
              <span aria-hidden className="max-sm:hidden">
                ·
              </span>
            </>
          )}
          <span className="shrink-0">
            <DateText post={p} />
          </span>
          <span aria-hidden>·</span>
          <span className={cn("shrink-0 font-medium", status.className)}>{status.label}</span>
          {p.status === "draft" && p.emailed && <span className="shrink-0">· Emailed</span>}
          <span className="hidden truncate opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:inline">
            {p.tag ? ` · in ${p.tag}` : ""} · {p.readMinutes} min read
          </span>
        </p>
      </div>

      <div className="hidden gap-6 xl:flex">
        <Metric icon={Globe} label="Visitors" value={p.visitors !== null ? formatNumber(p.visitors) : null} />
        <Metric icon={EnvelopeOpen} label="Newsletter open rate" value={p.openRate !== null ? formatPercent(p.openRate, 0) : null} />
        <Metric icon={CursorClick} label="Newsletter clicks" value={p.clicks !== null ? formatNumber(p.clicks) : null} />
        <Metric icon={UserPlus} label="New members" value={p.members !== null ? formatNumber(p.members) : null} />
      </div>

      <div ref={menuRef} className="relative z-[1] flex items-center gap-1 sm:ms-3">
        <Link
          href={editHref}
          aria-label={`Edit ${p.title || "Untitled"}`}
          title="Edit"
          tabIndex={-1}
          className="grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-3)] transition-[background-color,box-shadow,color] duration-150 group-hover:bg-[var(--o-raised)] group-hover:text-[var(--o-ink)] group-hover:shadow-[var(--sh-o-raised)]"
        >
          <PencilSimple size={16} />
        </Link>
        <button
          type="button"
          aria-label={`More actions for ${p.title || "Untitled"}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => onMenu(!menuOpen)}
          className={cn(
            "grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-3)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]",
            menuOpen && "bg-[var(--o-hover)] text-[var(--o-ink)]",
          )}
        >
          <DotsThree size={18} weight="bold" />
        </button>
        {menuOpen && (
          <div
            role="menu"
            aria-label="Post actions"
            className="absolute top-full right-0 z-20 mt-1 w-52 animate-pop rounded-[12px] bg-[var(--o-float-face)] p-1 shadow-[var(--sh-o-menu)] backdrop-blur-[24px] [--gap:0ms]"
          >
            <MenuLink href={editHref} icon={PencilSimple}>
              Edit
            </MenuLink>
            {p.status === "published" && (
              <MenuLink href={`/blog/${p.slug}`} icon={ArrowSquareOut} external>
                View live
              </MenuLink>
            )}
            <MenuAction icon={Copy} onClick={onDuplicate}>
              Duplicate
            </MenuAction>
            <MenuAction icon={Star} onClick={onFeature}>
              {p.featured ? "Unfeature" : "Feature"}
            </MenuAction>
            {p.status === "published" && (
              <MenuAction icon={Globe} onClick={onUnpublish}>
                Unpublish
              </MenuAction>
            )}
            {p.status === "scheduled" && (
              <MenuAction icon={X} onClick={onUnschedule}>
                Unschedule
              </MenuAction>
            )}
            <div className="my-1 h-px bg-[var(--o-line)]" />
            <MenuAction icon={Trash} onClick={onDelete} danger>
              Delete…
            </MenuAction>
          </div>
        )}
      </div>
    </li>
  );
}

const MENU_ITEM = "flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-left text-[13px] hover:bg-[var(--o-hover)] [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-[var(--o-ink-3)]";

function MenuLink({ href, icon: Glyph, external, children }: { href: string; icon: Icon; external?: boolean; children: ReactNode }) {
  return external ? (
    <a role="menuitem" href={href} target="_blank" rel="noreferrer" className={MENU_ITEM}>
      <Glyph />
      {children}
    </a>
  ) : (
    <Link role="menuitem" href={href} className={MENU_ITEM}>
      <Glyph />
      {children}
    </Link>
  );
}

function MenuAction({ icon: Glyph, onClick, danger, children }: { icon: Icon; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={cn(MENU_ITEM, danger && "text-[var(--o-bad)] [&_svg]:text-[var(--o-bad)]")}>
      <Glyph />
      {children}
    </button>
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

function FilterChip({ field, verb = "is", value, onClear }: { field: string; verb?: string; value: string; onClear: () => void }) {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white pr-1 pl-2.5 text-[12px] shadow-[inset_0_0_0_1px_var(--o-line-2)]">
      <span className="font-semibold text-[var(--o-accent)]">{field}</span>
      <span className="text-[var(--o-ink-3)]">{verb}</span>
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
  tags,
  authors,
  tag,
  author,
  onTag,
  onAuthor,
}: {
  tags: string[];
  authors: string[];
  tag: string | null;
  author: string | null;
  onTag: (t: string) => void;
  onAuthor: (a: string) => void;
}) {
  return (
    <div
      role="menu"
      className="absolute top-full right-0 z-20 mt-2 max-h-[420px] w-56 animate-pop overflow-y-auto rounded-[12px] bg-[var(--o-float-face)] p-1 shadow-[var(--sh-o-menu)] backdrop-blur-[24px] [--gap:0ms]"
    >
      <MenuGroup label="Tag">
        {tags.length === 0 && <p className="px-2 pb-1.5 text-[12px] text-[var(--o-ink-3)]">No tags yet</p>}
        {tags.map((t) => (
          <MenuItem key={t} checked={tag === t} onClick={() => onTag(t)}>
            {t}
          </MenuItem>
        ))}
      </MenuGroup>
      <div className="my-1 h-px bg-[var(--o-line)]" />
      <MenuGroup label="Author">
        {authors.length === 0 && <p className="px-2 pb-1.5 text-[12px] text-[var(--o-ink-3)]">No authors yet</p>}
        {authors.map((a) => (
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
      <span className="truncate">{children}</span>
      {checked && <Check size={14} weight="bold" className="absolute right-2 text-[var(--o-ink)]" />}
    </button>
  );
}
