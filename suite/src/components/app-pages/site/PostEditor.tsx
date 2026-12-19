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
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { caretBlock, fromHtml, isEmptyBlock, offsetWithin, placeCaret } from "../email/editable";
import { useDismiss, useResetOnHide } from "../email/useDismiss";
import { CARD_HTML, DEFAULT_EXCERPT, DEFAULT_POST_BODY, DEFAULT_TITLE, POST_PROSE, type CardId } from "./editor-content";
import { PostPreview } from "./PostPreview";
import { PostSettings } from "./PostSettings";
import { PublishFlow, type PublishResult } from "./PublishFlow";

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

type MenuState = { mode: "slash" | "plus"; block: HTMLElement; query: string; index: number; top: number };
type Tk = { key: string; top: number; target: "title" | "excerpt" | HTMLElement };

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
 * markers, the "+" button and `/` card menu — with writing focus fading the header chrome, and the
 * three-step publish flow.
 */
export function PostEditor() {
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [excerpt, setExcerpt] = useState(DEFAULT_EXCERPT);
  const [feature, setFeature] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"Draft" | "Published" | "Scheduled">("Draft");
  const [focus, setFocus] = useState(false);
  const [plusTop, setPlusTop] = useState<number | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [tks, setTks] = useState<Tk[]>([]);
  const [words, setWords] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const columnRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const excerptRef = useRef<HTMLTextAreaElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const plusBlock = useRef<HTMLElement | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  useDismiss(menu !== null, [menuRef], closeMenu);
  useResetOnHide(() => {
    setPublishing(false);
    setPreviewHtml(null);
    setMenu(null);
    setFocus(false);
  });
  useAutoHeight(titleRef, title);
  useAutoHeight(excerptRef, excerpt);

  const dirty = useCallback(() => {
    setSaving(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => setSaving(false), 700);
  }, []);
  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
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
  }, [scanTk, excerpt, feature]);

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

  const options = (() => {
    const q = (menu?.query ?? "").toLowerCase();
    return CARD_SECTIONS.map((s) => ({
      ...s,
      items: s.items.filter((it) => it.label.toLowerCase().includes(q) || it.shortcut.slice(1).startsWith(q)),
    })).filter((s) => s.items.length > 0);
  })();
  const flat = options.flatMap((s) => s.items);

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
    if (menu?.mode === "slash") {
      if (!block || block !== menu.block || !text.startsWith("/") || text.length > 24) setMenu(null);
      else setMenu({ ...menu, query: text.slice(1), index: 0 });
    } else if (block && block.tagName === "P" && text === "/") {
      openMenu("slash", block);
    }
    updatePlus();
    scanTk();
    dirty();
  }

  function pickCard(item: CardItem | undefined) {
    const body = bodyRef.current;
    if (!item || !menu || !body) return;
    const block = menu.block;
    setMenu(null);
    body.focus({ preventScroll: true });
    if (!body.contains(block)) return;
    const card = fromHtml(CARD_HTML[item.id]);
    const after = fromHtml(`<p><br></p>`);
    block.replaceWith(card);
    card.after(after);
    placeCaret(after, false);
    updatePlus();
    scanTk();
    dirty();
  }

  function onBodyKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    typed(e);
    if (!menu) {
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

  function published(result: PublishResult) {
    setStatus(result === "scheduled" ? "Scheduled" : "Published");
  }

  const chrome = cn("transition-opacity duration-200", focus && "pointer-events-none opacity-0");

  return (
    <div className="relative min-h-full">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 bg-[var(--o-canvas)]/80 px-4 backdrop-blur-sm md:px-6">
        <Link
          href="/app/site"
          className="-ml-1.5 flex h-8 items-center gap-1 rounded-[9px] pr-2.5 pl-1.5 text-[13px] font-medium text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
        >
          <CaretLeft size={14} weight="bold" />
          Posts
        </Link>
        <span aria-live="polite" className={cn("min-w-0 truncate text-[13px] whitespace-nowrap text-[#8e9cac]", chrome)}>
          {status} · {saving ? "saving…" : "saved"}
        </span>
        <div className={cn("ml-auto flex items-center gap-1.5", chrome)}>
          <Button variant="quiet" size="app" onClick={() => setPreviewHtml(bodyRef.current?.innerHTML ?? DEFAULT_POST_BODY)}>
            Preview
          </Button>
          <Button variant="ink" size="app" className="rounded-full px-4" onClick={() => setPublishing(true)}>
            {status === "Draft" ? "Publish" : "Update"}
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
        {feature ? (
          <div className="group/feat relative mb-8 aspect-[16/7] overflow-hidden rounded-md bg-[linear-gradient(135deg,#fee9f6,#f6c6e4_45%,#e99ccb)]">
            <span className="absolute bottom-3 left-4 font-sans text-[13px] text-[#c2298a]/70">Feature image</span>
            <button
              type="button"
              onClick={() => setFeature(false)}
              aria-label="Remove feature image"
              className="absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-white/90 text-[var(--o-ink-2)] opacity-0 shadow-border transition-opacity group-hover/feat:opacity-100 focus-visible:opacity-100"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <Button
            variant="quiet"
            size="sm"
            onClick={() => setFeature(true)}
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
          dangerouslySetInnerHTML={{ __html: DEFAULT_POST_BODY }}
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
            onMouseDown={(e) => e.preventDefault()}
            className="absolute left-6 z-20 max-h-[420px] w-[312px] animate-pop overflow-y-auto rounded-lg border border-black/[0.06] bg-white py-1 font-sans shadow-md [--gap:0ms] md:w-[348px]"
            style={{ top: menu.top }}
          >
            {flat.length === 0 ? (
              <p className="px-4 py-3 text-[13px] text-[#7c8b9a]">No cards match “/{menu.query}”</p>
            ) : (
              options.map((section, si) => (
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
          excerpt={excerpt}
          onExcerpt={(v) => {
            setExcerpt(v);
            dirty();
          }}
          onClose={() => setSettings(false)}
        />
      )}

      {publishing && (
        <PublishFlow
          title={title}
          excerpt={excerpt}
          onDone={published}
          onClose={() => setPublishing(false)}
          onView={() => {
            setPublishing(false);
            setPreviewHtml(bodyRef.current?.innerHTML ?? DEFAULT_POST_BODY);
          }}
        />
      )}

      {previewHtml !== null && <PostPreview html={previewHtml} title={title} excerpt={excerpt} feature={feature} onClose={() => setPreviewHtml(null)} />}
    </div>
  );
}
