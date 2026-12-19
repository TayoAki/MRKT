"use client";

import {
  BookmarkSimple,
  CaretCircleDown,
  CaretLeft,
  CursorClick,
  EnvelopeSimple,
  ImageSquare,
  Images,
  Info,
  Minus,
  Plus,
  SidebarSimple,
  UserPlus,
  X,
  YoutubeLogo,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { cn } from "@/lib/cn";
import { dateTimeLabel } from "@/lib/datetime";
import { useWorkspace } from "@/components/app/AppShell";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { savePost, unpublishPost, unschedulePost, type PostFieldsInput } from "@/app/app/site/actions";
import { caretBlock, fromHtml, isEmptyBlock, offsetWithin, placeCaret } from "../email/editable";
import { useDismiss, useResetOnHide } from "../email/useDismiss";
import { ConfirmDialog } from "./ConfirmDialog";
import { cardHtml, EMPTY_BODY, POST_PROSE, URL_CARDS, type CardId } from "./editor-content";
import { COVER_GRADIENTS, coverStyle, slugify, type PostStatus } from "./post-meta";
import { PostPreview } from "./PostPreview";
import { PostSettings } from "./PostSettings";
import { PublishFlow, type PublishDone } from "./PublishFlow";
import type { EditorPost, PublishOptions } from "./types";

type CardItem = { id: CardId; label: string; shortcut: string; icon: Icon; color?: string };

const CARD_SECTIONS: { label: string; items: CardItem[] }[] = [
  {
    label: "Primary",
    items: [
      { id: "image", label: "Image", shortcut: "/image", icon: ImageSquare },
      { id: "gallery", label: "Gallery", shortcut: "/gallery", icon: Images },
      { id: "button", label: "Button", shortcut: "/button", icon: CursorClick },
      { id: "callout", label: "Callout", shortcut: "/callout", icon: Info },
      { id: "toggle", label: "Toggle", shortcut: "/toggle", icon: CaretCircleDown },
      { id: "divider", label: "Divider", shortcut: "/divider", icon: Minus },
      { id: "signup", label: "Signup", shortcut: "/signup", icon: UserPlus },
      { id: "email", label: "Email content", shortcut: "/email", icon: EnvelopeSimple },
    ],
  },
  {
    label: "Embed",
    items: [
      { id: "youtube", label: "YouTube", shortcut: "/youtube", icon: YoutubeLogo, color: "#ff0000" },
      { id: "bookmark", label: "Bookmark", shortcut: "/bookmark", icon: BookmarkSimple },
    ],
  },
];

type MenuState = { mode: "slash" | "plus"; block: HTMLElement; query: string; index: number; top: number; urlFor?: CardItem };
type Tk = { key: string; top: number; target: "title" | "excerpt" | HTMLElement };
type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const AUTOSAVE_MS = 800;
const STATUS_LABEL: Record<PostStatus | "new", string> = { new: "New", draft: "Draft", scheduled: "Scheduled", published: "Published" };

function useAutoHeight(ref: RefObject<HTMLTextAreaElement | null>, value: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [ref, value]);
}

/**
 * Post editor (SITE_SPEC 7.8): Ghost's Koenig column — auto-height title, excerpt, Georgia body, TK
 * markers, the "+" button and `/` card menu — with writing focus fading the header chrome, autosave
 * ("Draft · saved", ⌘S saves now), the settings drawer and the three-step publish flow.
 */
export function PostEditor({
  initial,
  options,
  defaultAuthor,
  onCreated,
}: {
  initial: EditorPost | null;
  options: PublishOptions;
  defaultAuthor: string;
  onCreated: (id: string) => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { workspace } = useWorkspace();
  const tz = workspace.timezone;
  const [, startTransition] = useTransition();

  const [postId, setPostId] = useState<string | null>(initial?.id ?? null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? "");
  const [tag, setTag] = useState<string | null>(initial?.tag ?? null);
  const [cover, setCover] = useState<string | null>(initial?.cover ?? null);
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [autoSlug, setAutoSlug] = useState(initial?.autoSlug ?? true);
  const [featured, setFeatured] = useState(initial?.featured ?? false);
  const [authorName, setAuthorName] = useState(initial?.authorName || defaultAuthor);
  const [status, setStatus] = useState<PostStatus | "new">(initial?.status ?? "new");
  const [publishedAt, setPublishedAt] = useState<Date | null>(initial?.publishedAt ?? null);
  const [publishedEdit, setPublishedEdit] = useState<{ date: string; time: string } | null>(null);
  const [scheduledAt, setScheduledAt] = useState<Date | null>(initial?.scheduledAt ?? null);
  const [emailed, setEmailed] = useState(initial?.emailed ?? false);
  const [save, setSave] = useState<SaveState>(initial ? "saved" : "idle");

  const [focus, setFocus] = useState(false);
  const [plusTop, setPlusTop] = useState<number | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [cardUrl, setCardUrl] = useState("");
  const [tks, setTks] = useState<Tk[]>([]);
  const [words, setWords] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tkWarning, setTkWarning] = useState(false);

  const columnRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const excerptRef = useRef<HTMLTextAreaElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const plusBlock = useRef<HTMLElement | null>(null);
  const [initialHtml] = useState(() => initial?.html || EMPTY_BODY);

  // Autosave bookkeeping (refs so timers and the unmount flush always see the latest values).
  const idRef = useRef<string | null>(initial?.id ?? null);
  const htmlRef = useRef(initialHtml);
  const version = useRef(0);
  const savedVersion = useRef(0);
  const inflight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldsRef = useRef<Omit<PostFieldsInput, "html">>({ title: "", excerpt: "", tag: null, cover: null, slug: "", autoSlug: true, featured: false, authorName: "" });
  const flushRef = useRef<(() => Promise<boolean>) | null>(null);
  /** Set when the user leaves through the Posts link, so a pending first save doesn't rewrite the URL. */
  const leaving = useRef(false);
  // Latest field values for timers, ⌘S and the unmount save.
  useLayoutEffect(() => {
    fieldsRef.current = {
      title,
      excerpt,
      tag,
      cover,
      slug: autoSlug ? slugify(title) || "untitled" : slug,
      autoSlug,
      featured,
      authorName,
      publishedAt: publishedEdit,
    };
  });

  const closeMenu = useCallback(() => setMenu(null), []);
  useDismiss(menu !== null, [menuRef], closeMenu);
  useAutoHeight(titleRef, title);
  useAutoHeight(excerptRef, excerpt);

  const hasContent = () =>
    Boolean(fieldsRef.current.title.trim() || fieldsRef.current.excerpt.trim() || (bodyRef.current?.textContent ?? "").trim() || bodyRef.current?.querySelector("[data-card], hr"));

  /** Saves now (waits for a running save first). Resolves true when everything is saved. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    while (inflight.current) await inflight.current;
    if (idRef.current && version.current === savedVersion.current) return true;
    if (!idRef.current && !hasContent()) return true;
    const v = version.current;
    const fields: PostFieldsInput = { ...fieldsRef.current, html: bodyRef.current?.innerHTML ?? htmlRef.current };
    setSave("saving");
    const run = (async () => {
      const res = await savePost(idRef.current, fields);
      if ("error" in res) {
        setSave("error");
        toast(res.error);
        return false;
      }
      if (!idRef.current) {
        idRef.current = res.id;
        setPostId(res.id);
        setStatus((s) => (s === "new" ? "draft" : s));
        if (!leaving.current) onCreated(res.id);
      }
      setSlug(res.slug);
      savedVersion.current = Math.max(savedVersion.current, v);
      const clean = version.current === savedVersion.current;
      setSave(clean ? "saved" : "dirty");
      if (!clean) timer.current = setTimeout(() => void flushRef.current?.(), AUTOSAVE_MS);
      return true;
    })();
    inflight.current = run;
    try {
      return await run;
    } finally {
      if (inflight.current === run) inflight.current = null;
    }
  }, [onCreated, toast]);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  const dirty = useCallback(() => {
    version.current += 1;
    setSave("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), AUTOSAVE_MS);
  }, [flush]);

  // Field changes made through the settings drawer and cover buttons (the save reads them after render).
  const touch = dirty;

  // ⌘S / Ctrl+S saves immediately.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void flush();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flush]);

  // Warn before closing the tab with unsaved changes; save when the editor is hidden or unmounted.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (version.current !== savedVersion.current && (idRef.current || hasContent())) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (timer.current) clearTimeout(timer.current);
      if (version.current !== savedVersion.current && idRef.current) {
        void savePost(idRef.current, { ...fieldsRef.current, html: htmlRef.current });
        savedVersion.current = version.current;
      }
    };
  }, []);

  useResetOnHide(() => {
    setPublishing(false);
    setPreviewUrl(null);
    setMenu(null);
    setFocus(false);
  });

  // Saved cards come back without contenteditable=false (the sanitizer drops it); restore it.
  useLayoutEffect(() => {
    bodyRef.current?.querySelectorAll<HTMLElement>("[data-card], figure").forEach((el) => el.setAttribute("contenteditable", "false"));
  }, []);

  /** TK markers beside the title, excerpt and any body block containing a "TK" placeholder. */
  const scanTk = useCallback(() => {
    const col = columnRef.current;
    const body = bodyRef.current;
    if (!col || !body) return;
    const next: Tk[] = [];
    const has = (s: string) => /\bTK\b/.test(s);
    if (titleRef.current && has(titleRef.current.value)) next.push({ key: "title", top: offsetWithin(titleRef.current, col).top + 18, target: "title" });
    if (excerptRef.current && has(excerptRef.current.value))
      next.push({ key: "excerpt", top: offsetWithin(excerptRef.current, col).top + 6, target: "excerpt" });
    Array.from(body.children).forEach((el, i) => {
      if (el instanceof HTMLElement && has(el.textContent ?? "")) next.push({ key: `b${i}`, top: offsetWithin(el, col).top + 5, target: el });
    });
    setTks(next);
    setWords((body.textContent ?? "").split(/\s+/).filter(Boolean).length + title.split(/\s+/).filter(Boolean).length);
  }, [title]);

  useLayoutEffect(() => {
    scanTk();
    window.addEventListener("resize", scanTk);
    return () => window.removeEventListener("resize", scanTk);
  }, [scanTk, excerpt, cover]);

  // Writing focus: typing hides the header chrome; 10px of pointer travel brings it back.
  useEffect(() => {
    if (!focus) return;
    let origin: { x: number; y: number } | null = null;
    const onMove = (e: PointerEvent) => {
      if (!origin) {
        origin = { x: e.clientX, y: e.clientY };
        return;
      }
      if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 10) setFocus(false);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [focus]);

  function typed(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.length === 1 || e.key === "Backspace" || e.key === "Enter" || e.key === "Delete") setFocus(true);
  }

  const options_ = (() => {
    const q = (menu?.query ?? "").toLowerCase();
    return CARD_SECTIONS.map((s) => ({
      ...s,
      items: s.items.filter((it) => it.label.toLowerCase().includes(q) || it.shortcut.slice(1).startsWith(q)),
    })).filter((s) => s.items.length > 0);
  })();
  const flat = options_.flatMap((s) => s.items);

  const updatePlus = useCallback(() => {
    const body = bodyRef.current;
    const col = columnRef.current;
    const block = caretBlock(body);
    if (!body || !col || !block || block.tagName !== "P" || !isEmptyBlock(block)) {
      plusBlock.current = null;
      setPlusTop(null);
      return;
    }
    plusBlock.current = block;
    setPlusTop(offsetWithin(block, col).top + block.offsetHeight / 2 - 18);
  }, []);

  useEffect(() => {
    const onSel = () => {
      if (document.activeElement === bodyRef.current) updatePlus();
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, [updatePlus]);

  function openMenu(mode: MenuState["mode"], block: HTMLElement) {
    const col = columnRef.current;
    if (!col) return;
    setMenu({ mode, block, query: "", index: 0, top: offsetWithin(block, col).top + block.offsetHeight + 8 });
  }

  function onBodyInput() {
    const block = caretBlock(bodyRef.current);
    const text = block?.textContent ?? "";
    if (menu?.mode === "slash" && !menu.urlFor) {
      if (!block || block !== menu.block || !text.startsWith("/") || text.length > 24) setMenu(null);
      else setMenu({ ...menu, query: text.slice(1), index: 0 });
    } else if (block && block.tagName === "P" && text === "/") {
      openMenu("slash", block);
    }
    htmlRef.current = bodyRef.current?.innerHTML ?? htmlRef.current;
    updatePlus();
    scanTk();
    dirty();
  }

  function insertCard(item: CardItem, url?: string) {
    const body = bodyRef.current;
    if (!menu || !body) return;
    const html = cardHtml(item.id, { newsletter: options.newsletterName, domain: options.siteDomain, url });
    if (!html) {
      toast(item.id === "youtube" ? "That isn't a YouTube link" : "Enter a full link starting with https://");
      return;
    }
    const block = menu.block;
    setMenu(null);
    setCardUrl("");
    body.focus({ preventScroll: true });
    if (!body.contains(block)) return;
    const card = fromHtml(html);
    const after = fromHtml(`<p><br></p>`);
    block.replaceWith(card);
    card.after(after);
    placeCaret(after, false);
    htmlRef.current = body.innerHTML;
    updatePlus();
    scanTk();
    dirty();
  }

  function pickCard(item: CardItem | undefined) {
    if (!item || !menu) return;
    if (URL_CARDS[item.id]) {
      setCardUrl("");
      setMenu({ ...menu, urlFor: item });
      return;
    }
    insertCard(item);
  }

  function onBodyKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    typed(e);
    if (!menu || menu.urlFor) {
      if (e.key === "/" && plusBlock.current) setFocus(true);
      return;
    }
    const n = flat.length;
    if (e.key === "Escape") {
      e.preventDefault();
      setMenu(null);
    } else if ((e.key === "Enter" || e.key === "Tab") && n > 0) {
      e.preventDefault();
      pickCard(flat[menu.index]);
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && n > 0) {
      e.preventDefault();
      const d = e.key === "ArrowDown" ? 1 : -1;
      setMenu({ ...menu, index: (menu.index + d + n) % n });
    }
  }

  function jumpToTk(t: Tk) {
    if (t.target === "title" || t.target === "excerpt") {
      const el = t.target === "title" ? titleRef.current : excerptRef.current;
      if (!el) return;
      const i = el.value.search(/\bTK\b/);
      el.focus();
      el.setSelectionRange(i, i + 2);
      return;
    }
    const walker = document.createTreeWalker(t.target, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const i = (n.textContent ?? "").search(/\bTK\b/);
      if (i < 0) continue;
      bodyRef.current?.focus({ preventScroll: true });
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + 2);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(r);
      return;
    }
  }

  const liveUrl = status === "published" ? `/blog/${slug}` : postId ? `/blog/preview/${postId}` : null;

  async function openPreview() {
    if (!(await flush())) return;
    if (!idRef.current) {
      toast("Write something first, then preview it");
      return;
    }
    setPreviewUrl(status === "published" ? `/blog/${slug}` : `/blog/preview/${idRef.current}`);
  }

  async function onPrimary(skipTkCheck = false) {
    if (status === "published" || status === "scheduled") {
      if (await flush()) toast(status === "published" ? "Post updated" : "Scheduled post updated");
      return;
    }
    if (!title.trim()) {
      toast("Add a title before publishing");
      titleRef.current?.focus();
      return;
    }
    if (tks.length > 0 && !skipTkCheck) {
      setTkWarning(true);
      return;
    }
    if (!(await flush()) || !idRef.current) return;
    setPublishing(true);
  }

  function takeDown() {
    const id = idRef.current;
    if (!id) return;
    setBusy(true);
    startTransition(async () => {
      if (!(await flush())) {
        setBusy(false);
        return;
      }
      const res = status === "published" ? await unpublishPost(id) : await unschedulePost(id);
      setBusy(false);
      if ("error" in res) {
        toast(res.error);
        return;
      }
      toast(status === "published" ? "Post unpublished" : "Post unscheduled");
      setStatus("draft");
      setPublishedAt(null);
      setScheduledAt(null);
      setPublishedEdit(null);
    });
  }

  function published(result: PublishDone) {
    if (result.status === "published") {
      setStatus("published");
      setPublishedAt(new Date());
      setAutoSlug(false);
      if (result.slug) setSlug(result.slug);
    } else if (result.status === "scheduled") {
      setStatus("scheduled");
      setScheduledAt(result.scheduledAt ?? null);
    }
    if (result.emailed) setEmailed(true);
  }

  const chrome = cn("transition-opacity duration-200", focus && "pointer-events-none opacity-0");
  const saveText = { idle: "", dirty: "unsaved", saving: "saving…", saved: "saved", error: "not saved" }[save];
  const statusText =
    status === "scheduled" && scheduledAt ? `Scheduled for ${dateTimeLabel(scheduledAt, tz)}` : STATUS_LABEL[status];
  const coverCss = coverStyle(cover);

  return (
    <div className="relative min-h-full">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 bg-[var(--o-canvas)]/80 px-4 backdrop-blur-sm md:px-6">
        <Link
          href="/app/site"
          onClick={() => {
            leaving.current = true;
            void flush();
          }}
          className="-ml-1.5 flex h-8 items-center gap-1 rounded-[9px] pr-2.5 pl-1.5 text-[13px] font-medium text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
        >
          <CaretLeft size={14} weight="bold" />
          Posts
        </Link>
        <span
          aria-live="polite"
          suppressHydrationWarning
          className={cn("min-w-0 truncate text-[13px] whitespace-nowrap text-[#8e9cac]", save === "error" && "text-[var(--o-bad)]", chrome)}
        >
          {statusText}
          {saveText && ` · ${saveText}`}
        </span>
        <div className={cn("ml-auto flex items-center gap-1.5", chrome)}>
          {(status === "published" || status === "scheduled") && (
            <Button variant="quiet" size="app" disabled={busy} onClick={takeDown} className="max-sm:hidden">
              {status === "published" ? "Unpublish" : "Unschedule"}
            </Button>
          )}
          <Button variant="quiet" size="app" onClick={() => void openPreview()}>
            Preview
          </Button>
          <Button variant="ink" size="app" className="rounded-full px-4" onClick={() => void onPrimary()}>
            {status === "published" || status === "scheduled" ? "Update" : "Publish"}
          </Button>
          <Button
            variant="quiet"
            size="icon"
            aria-label="Post settings"
            aria-pressed={settings}
            onClick={() => setSettings((v) => !v)}
            className={cn(settings && "bg-[var(--o-hover)] text-[var(--o-ink)]")}
          >
            <SidebarSimple size={18} />
          </Button>
        </div>
      </header>

      <div ref={columnRef} className="relative mx-auto max-w-[740px] px-6 pt-10 pb-40">
        {coverCss ? (
          <div className="group/feat relative mb-8 aspect-[16/7] overflow-hidden rounded-md bg-cover bg-center" style={coverCss}>
            <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 transition-opacity group-hover/feat:opacity-100 focus-within:opacity-100">
              <button
                type="button"
                onClick={() => setSettings(true)}
                className="h-8 rounded-full bg-white/90 px-3 font-sans text-[13px] font-medium text-[var(--o-ink-2)] shadow-border hover:text-[var(--o-ink)]"
              >
                Change
              </button>
              <button
                type="button"
                onClick={() => {
                  setCover(null);
                  touch();
                }}
                aria-label="Remove feature image"
                className="grid size-8 place-items-center rounded-full bg-white/90 text-[var(--o-ink-2)] shadow-border hover:text-[var(--o-ink)]"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        ) : (
          <Button
            variant="quiet"
            size="sm"
            onClick={() => {
              setCover(COVER_GRADIENTS[(postId ?? title).length % COVER_GRADIENTS.length]);
              touch();
            }}
            className={cn("-ml-2.5 mb-6 text-[13px] text-[var(--o-ink-3)]", chrome)}
          >
            <Plus size={14} />
            Add feature image
          </Button>
        )}

        <textarea
          ref={titleRef}
          rows={1}
          value={title}
          aria-label="Post title"
          placeholder="Post title"
          autoFocus={!initial}
          onChange={(e) => {
            setTitle(e.target.value);
            dirty();
          }}
          onKeyDown={(e) => {
            typed(e);
            if (e.key === "Enter") {
              e.preventDefault();
              excerptRef.current?.focus();
            }
          }}
          className="block w-full resize-none overflow-hidden bg-transparent text-[36px] leading-[1.18] font-bold tracking-[-0.017em] text-[var(--o-ink)] outline-none [field-sizing:content] placeholder:text-[#aeb7c1] md:text-[48px]"
        />
        <textarea
          ref={excerptRef}
          rows={1}
          value={excerpt}
          aria-label="Excerpt"
          placeholder="Add an excerpt"
          onChange={(e) => {
            setExcerpt(e.target.value);
            dirty();
          }}
          onKeyDown={(e) => {
            typed(e);
            if (e.key === "Enter") {
              e.preventDefault();
              bodyRef.current?.focus();
            }
          }}
          className="mt-4 block w-full resize-none overflow-hidden bg-transparent text-[20px] leading-[1.5] font-[440] text-[var(--o-ink)]/90 outline-none [field-sizing:content] placeholder:text-[#aeb7c1]"
        />
        <hr className="mt-6 mb-10 border-[var(--o-line)]" />

        <div
          ref={bodyRef}
          role="textbox"
          aria-multiline="true"
          aria-label="Post body"
          contentEditable
          suppressContentEditableWarning
          spellCheck
          onInput={onBodyInput}
          onKeyDown={onBodyKeyDown}
          onFocus={() => document.execCommand("defaultParagraphSeparator", false, "p")}
          onBlur={() => setPlusTop(null)}
          className={cn("min-h-[240px] font-serif text-[19px] leading-[30px] text-[#15171a] outline-none", POST_PROSE)}
          style={{ fontFamily: "Georgia, serif" }}
          dangerouslySetInnerHTML={{ __html: initialHtml }}
        />

        {tks.map((t) => (
          <button
            key={t.key}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => jumpToTk(t)}
            title="Placeholder to replace before publishing"
            className="absolute -right-1 rounded bg-[#fee9f6] px-1 font-mono text-[10px] leading-4 font-semibold text-[#c2298a] transition-colors hover:bg-[#fbd3ea] md:right-auto md:left-[-24px]"
            style={{ top: t.top }}
          >
            TK
          </button>
        ))}

        {plusTop !== null && !menu && (
          <button
            type="button"
            aria-label="Add a card"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => plusBlock.current && openMenu("plus", plusBlock.current)}
            className="absolute right-6 grid size-9 animate-fade-in place-items-center rounded-full border border-[#ced4d9] bg-white text-[#394047] transition-colors hover:border-[#394047] md:right-auto md:left-[-42px]"
            style={{ top: plusTop }}
          >
            <Plus size={16} />
          </button>
        )}

        {menu && (
          <div
            ref={menuRef}
            role="listbox"
            aria-label="Add a card"
            onMouseDown={(e) => {
              if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
            }}
            className="absolute left-6 z-20 max-h-[420px] w-[312px] animate-pop overflow-y-auto rounded-lg border border-black/[0.06] bg-white py-1 font-sans shadow-md [--gap:0ms] md:w-[348px]"
            style={{ top: menu.top }}
          >
            {menu.urlFor ? (
              <form
                className="flex items-center gap-2 p-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  insertCard(menu.urlFor!, cardUrl);
                }}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-[5px] border border-[#ebeef0] bg-white" style={{ color: menu.urlFor.color ?? "#394047" }}>
                  <menu.urlFor.icon size={16} weight={menu.urlFor.color ? "fill" : "regular"} />
                </span>
                <input
                  autoFocus
                  type="url"
                  value={cardUrl}
                  onChange={(e) => setCardUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      setMenu(null);
                      bodyRef.current?.focus();
                    }
                  }}
                  placeholder={URL_CARDS[menu.urlFor.id]}
                  aria-label={URL_CARDS[menu.urlFor.id]}
                  className="h-8 min-w-0 flex-1 rounded-md px-2 text-[13.5px] text-[#23292f] outline-none placeholder:text-[#aeb7c1]"
                />
                <button type="submit" className="h-7 rounded-md bg-[#15171a] px-2.5 text-[12px] font-semibold text-white disabled:opacity-40" disabled={!cardUrl.trim()}>
                  Add
                </button>
              </form>
            ) : flat.length === 0 ? (
              <p className="px-4 py-3 text-[13px] text-[#7c8b9a]">No cards match “/{menu.query}”</p>
            ) : (
              options_.map((section, si) => (
                <div key={section.label} role="group" aria-label={section.label}>
                  <p
                    className={cn(
                      "px-4 pt-3 pb-2 text-[11px] font-semibold tracking-wide text-[#7c8b9a] uppercase",
                      si > 0 && "border-t border-[#ebeef0]",
                    )}
                  >
                    {section.label}
                  </p>
                  {section.items.map((it) => {
                    const i = flat.indexOf(it);
                    const active = i === menu.index;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onPointerMove={() => setMenu((m) => (m ? { ...m, index: i } : m))}
                        onClick={() => pickCard(it)}
                        className={cn(
                          "group mx-2 flex w-[calc(100%-16px)] items-center gap-3 rounded-md px-2 py-[6px] text-left",
                          active && "bg-[#f4f5f6]",
                        )}
                      >
                        <span className="grid size-7 shrink-0 place-items-center rounded-[5px] border border-[#ebeef0] bg-white" style={{ color: it.color ?? "#394047" }}>
                          <it.icon size={16} weight={it.color ? "fill" : "regular"} />
                        </span>
                        <span className="text-[13.5px] font-medium tracking-[.02rem] text-[#23292f]">{it.label}</span>
                        <span className={cn("ml-auto font-mono text-[12px] text-[#aeb7c1]", active ? "visible" : "invisible group-hover:visible")}>
                          {it.shortcut}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <p
        aria-hidden
        className={cn("pointer-events-none fixed right-6 bottom-5 hidden text-xs text-[var(--o-ink-3)] tabular-nums md:block", chrome)}
      >
        {words} words
      </p>

      {settings && (
        <PostSettings
          postId={postId}
          status={status}
          title={title}
          bodyHtml={() => bodyRef.current?.innerHTML ?? htmlRef.current}
          slug={autoSlug ? slugify(title) || "untitled" : slug}
          onSlug={(v) => {
            setSlug(v);
            setAutoSlug(false);
            touch();
          }}
          domain={options.siteDomain}
          publishedAt={publishedAt}
          onPublishedAt={(v) => {
            setPublishedEdit(v);
            touch();
          }}
          tag={tag}
          tags={options.tags}
          onTag={(v) => {
            setTag(v);
            touch();
          }}
          excerpt={excerpt}
          onExcerpt={(v) => {
            setExcerpt(v);
            touch();
          }}
          onTitle={(v) => {
            setTitle(v);
            touch();
          }}
          authorName={authorName}
          onAuthor={(v) => {
            setAuthorName(v);
            touch();
          }}
          featured={featured}
          onFeatured={(v) => {
            setFeatured(v);
            touch();
          }}
          cover={cover}
          onCover={(v) => {
            setCover(v);
            touch();
          }}
          liveUrl={liveUrl}
          onDeleted={() => {
            version.current = savedVersion.current;
            router.push("/app/site");
          }}
          onClose={() => setSettings(false)}
        />
      )}

      {publishing && postId && (
        <PublishFlow
          postId={postId}
          title={title}
          excerpt={excerpt}
          cover={cover}
          authorName={authorName}
          emailed={emailed}
          options={options}
          onDone={published}
          onClose={() => setPublishing(false)}
        />
      )}

      {tkWarning && (
        <ConfirmDialog
          title="This post still has placeholders"
          confirmLabel="Publish anyway"
          onCancel={() => {
            setTkWarning(false);
            if (tks[0]) jumpToTk(tks[0]);
          }}
          onConfirm={() => {
            setTkWarning(false);
            void onPrimary(true);
          }}
        >
          {tks.length === 1 ? "One spot is" : `${tks.length} spots are`} marked <b className="font-semibold text-[#c2298a]">TK</b>. Readers will see it as
          written.
        </ConfirmDialog>
      )}

      {previewUrl !== null && (
        <PostPreview url={previewUrl} domain={options.siteDomain} slug={slug} published={status === "published"} onClose={() => setPreviewUrl(null)} />
      )}
    </div>
  );
}
