"use client";

import {
  CaretDown,
  CircleNotch,
  CursorClick,
  Image as ImageIcon,
  LinkSimple,
  ListBullets,
  ListNumbers,
  Minus,
  Plus,
  Quotes,
  Sparkle,
  Square,
  TextB,
  TextHOne,
  TextHTwo,
  TextItalic,
  TextT,
  TextUnderline,
  X,
  type Icon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { useToast } from "@/components/app/Toast";
import { BLOCK_HTML, buttonBlockHtml, EMAIL_PROSE, imageBlockHtml, type BlockKind } from "./composer-content";
import { caretBlock, fromHtml, isEmptyBlock, offsetWithin, placeCaret } from "./editable";
import type { AudienceOption } from "./types";
import { useDismiss } from "./useDismiss";

const BLOCKS: { id: BlockKind; label: string; icon: Icon }[] = [
  { id: "text", label: "Text", icon: TextT },
  { id: "h1", label: "Heading 1", icon: TextHOne },
  { id: "h2", label: "Heading 2", icon: TextHTwo },
  { id: "quote", label: "Quote", icon: Quotes },
  { id: "bullets", label: "Bullets", icon: ListBullets },
  { id: "numbers", label: "Numbers", icon: ListNumbers },
  { id: "divider", label: "Divider", icon: Minus },
  { id: "image", label: "Image", icon: ImageIcon },
  { id: "button", label: "Button", icon: CursorClick },
  { id: "box", label: "Box", icon: Square },
];
const FIELDS = ["first_name", "last_name", "company", "email", "city"];

type Option = { kind: "block"; id: BlockKind; label: string; icon: Icon } | { kind: "field"; id: string; label: string };

type MenuState = { mode: "slash" | "plus"; block: HTMLElement; query: string; index: number; top: number; left: number };

/** The inline bar under the toolbar for link, image and button addresses. */
type Bar =
  | { mode: "link"; range: Range | null; target: HTMLAnchorElement | null; href: string }
  | { mode: "image"; block: HTMLElement | null; replace: boolean; href: string }
  | { mode: "button"; target: HTMLAnchorElement; href: string; label: string };

/** Accepts http(s) and mailto links; adds https:// to bare domains. Returns null when it isn't a link. */
export function normalizeUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (/^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/i.test(v)) return v;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v.replace(/^\/\//, "")}`;
  try {
    const u = new URL(withScheme);
    if ((u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".")) return u.toString();
  } catch {}
  return null;
}

/**
 * Write step (SITE_SPEC 7.5): MailCheap header rows, a formatting toolbar, and a contentEditable body
 * with the `/` block menu (5-column tiles + merge-tag pills) and a "+" button beside empty lines.
 */
export function ComposeWrite({
  subject,
  onSubject,
  preview,
  onPreview,
  from,
  onFrom,
  audience,
  onAudience,
  audiences,
  initialBody,
  onBody,
  subjectRef,
  previewRef,
  bodyRef,
  readOnly,
  footer,
  siteDomain,
  onSuggest,
}: {
  subject: string;
  onSubject: (v: string) => void;
  preview: string;
  onPreview: (v: string) => void;
  from: string;
  onFrom: (v: string) => void;
  audience: string;
  onAudience: (v: string) => void;
  audiences: AudienceOption[];
  initialBody: string;
  onBody: (html: string) => void;
  subjectRef: RefObject<HTMLInputElement | null>;
  previewRef: RefObject<HTMLInputElement | null>;
  bodyRef: RefObject<HTMLDivElement | null>;
  readOnly: boolean;
  footer: { postalAddress: string; note: string };
  siteDomain: string;
  onSuggest: () => Promise<{ options: string[] } | { error: string }>;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const plusBlock = useRef<HTMLElement | null>(null);
  const [plusTop, setPlusTop] = useState<number | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [bar, setBar] = useState<Bar | null>(null);
  const [active, setActive] = useState<Set<string>>(() => new Set());
  const [body] = useState(initialBody);
  const { toast } = useToast();
  const closeMenu = useCallback(() => setMenu(null), []);
  useDismiss(menu !== null, [menuRef], closeMenu);

  const options: Option[] = (() => {
    const q = (menu?.query ?? "").toLowerCase();
    const blocks = BLOCKS.filter((b) => b.label.toLowerCase().includes(q)).map((b) => ({ kind: "block" as const, ...b }));
    const fields = FIELDS.filter((f) => f.includes(q.replace(/\s/g, "_"))).map((f) => ({ kind: "field" as const, id: f, label: `{{${f}}}` }));
    return [...blocks, ...fields];
  })();

  const emit = useCallback(() => {
    const el = bodyRef.current;
    if (el) onBody(el.innerHTML);
  }, [onBody, bodyRef]);

  /** Shows the "+" beside the caret's block when that block is an empty paragraph. */
  const updatePlus = useCallback(() => {
    const el = bodyRef.current;
    const wrap = wrapRef.current;
    const block = caretBlock(el);
    if (!el || !wrap || !block || block.tagName !== "P" || !isEmptyBlock(block)) {
      plusBlock.current = null;
      setPlusTop(null);
      return;
    }
    plusBlock.current = block;
    setPlusTop(offsetWithin(block, wrap).top + block.offsetHeight / 2 - 14);
  }, [bodyRef]);

  const updateActive = useCallback(() => {
    const el = bodyRef.current;
    const sel = window.getSelection();
    if (!el || !sel?.anchorNode || !el.contains(sel.anchorNode)) return;
    const next = new Set<string>();
    for (const cmd of ["bold", "italic", "underline", "insertUnorderedList"]) if (document.queryCommandState(cmd)) next.add(cmd);
    const fmt = String(document.queryCommandValue("formatBlock")).toLowerCase();
    if (fmt) next.add(fmt);
    setActive((prev) => (prev.size === next.size && [...next].every((k) => prev.has(k)) ? prev : next));
  }, [bodyRef]);

  useEffect(() => {
    const onSel = () => {
      const el = bodyRef.current;
      if (!el || document.activeElement !== el) return;
      updatePlus();
      updateActive();
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, [bodyRef, updatePlus, updateActive]);

  function openMenu(mode: MenuState["mode"], block: HTMLElement) {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const off = offsetWithin(block, wrap);
    setMenu({ mode, block, query: "", index: 0, top: off.top + block.offsetHeight + 6, left: Math.max(8, off.left - 8) });
  }

  function onInput() {
    const block = caretBlock(bodyRef.current);
    const text = block?.textContent ?? "";
    if (menu?.mode === "slash") {
      if (!block || block !== menu.block || !text.startsWith("/") || text.length > 24) setMenu(null);
      else setMenu({ ...menu, query: text.slice(1), index: 0 });
    } else if (block && text === "/" && (block.tagName === "P" || block.tagName.startsWith("H"))) {
      openMenu("slash", block);
    }
    updatePlus();
    emit();
  }

  function pick(option: Option | undefined) {
    const el = bodyRef.current;
    if (!option || !menu || !el) return;
    const block = menu.block;
    setMenu(null);
    el.focus({ preventScroll: true });
    if (!el.contains(block)) return;
    if (option.kind === "field") {
      const pill = fromHtml(`<span data-merge="${option.id}" contenteditable="false">{{${option.id}}}</span>`);
      const space = document.createTextNode("\u00a0");
      block.replaceChildren(pill, space);
      placeCaret(space, true);
    } else if (option.id === "image") {
      block.replaceChildren(document.createElement("br"));
      setBar({ mode: "image", block, replace: true, href: "" });
      return;
    } else if (option.id === "button") {
      const p = fromHtml(buttonBlockHtml(`https://${siteDomain}`, "Read more"));
      block.replaceWith(p);
      const after = fromHtml(`<p><br></p>`);
      p.after(after);
      placeCaret(after, false);
      const a = p.querySelector("a") as HTMLAnchorElement;
      setBar({ mode: "button", target: a, href: a.getAttribute("href") ?? "", label: a.textContent ?? "" });
    } else {
      insertBlock(block, option.id, true);
    }
    updatePlus();
    emit();
  }

  /** Replaces (or follows) `block` with a new block of `kind` and moves the caret into it. */
  function insertBlock(block: HTMLElement, kind: Exclude<BlockKind, "image" | "button">, replace: boolean) {
    const el = fromHtml(BLOCK_HTML[kind]);
    if (replace) block.replaceWith(el);
    else block.after(el);
    let target: HTMLElement | null = el.hasAttribute("data-focus") ? el : el.querySelector<HTMLElement>("[data-focus]");
    if (kind === "divider") {
      const p = fromHtml(`<p><br></p>`);
      el.after(p);
      target = p;
    }
    target?.removeAttribute("data-focus");
    if (target) placeCaret(target, false);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!menu) return;
    const n = options.length;
    if (e.key === "Escape") {
      e.preventDefault();
      setMenu(null);
    } else if (e.key === "Enter" || e.key === "Tab") {
      if (n === 0) return setMenu(null);
      e.preventDefault();
      pick(options[menu.index]);
    } else if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key) && n > 0) {
      e.preventDefault();
      const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" ? 5 : -5;
      setMenu({ ...menu, index: Math.min(n - 1, Math.max(0, menu.index + delta)) });
    }
  }

  /** Clicking a link or a button block in the body opens the address bar for it. */
  function onBodyClick(e: MouseEvent<HTMLDivElement>) {
    const a = (e.target as HTMLElement).closest("a");
    if (!a || !bodyRef.current?.contains(a)) return;
    e.preventDefault();
    if (readOnly) {
      const href = a.getAttribute("href");
      if (href && /^https?:/i.test(href)) window.open(href, "_blank", "noopener,noreferrer");
      return;
    }
    if (a.hasAttribute("data-button")) setBar({ mode: "button", target: a, href: a.getAttribute("href") ?? "", label: a.textContent ?? "" });
    else setBar({ mode: "link", range: null, target: a, href: a.getAttribute("href") ?? "" });
  }

  /** Toolbar: execCommand keeps native undo; mousedown is prevented so the selection stays put. */
  function format(cmd: string) {
    const el = bodyRef.current;
    if (!el) return;
    if (document.activeElement !== el) el.focus();
    const fmt = String(document.queryCommandValue("formatBlock")).toLowerCase();
    switch (cmd) {
      case "h2":
        document.execCommand("formatBlock", false, fmt === "h2" ? "p" : "h2");
        break;
      case "quote":
        document.execCommand("formatBlock", false, fmt === "blockquote" ? "p" : "blockquote");
        break;
      case "link": {
        const sel = window.getSelection();
        const inLink = sel?.anchorNode ? (sel.anchorNode.parentElement?.closest("a") ?? null) : null;
        if (inLink && el.contains(inLink) && !inLink.hasAttribute("data-button")) {
          setBar({ mode: "link", range: null, target: inLink, href: inLink.getAttribute("href") ?? "" });
          return;
        }
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
          toast("Select some text to link");
          return;
        }
        setBar({ mode: "link", range: sel.getRangeAt(0).cloneRange(), target: null, href: "" });
        return;
      }
      case "image": {
        const block = caretBlock(el) ?? (el.lastElementChild as HTMLElement | null);
        setBar({ mode: "image", block, replace: !!block && isEmptyBlock(block), href: "" });
        return;
      }
      default:
        document.execCommand(cmd);
    }
    updateActive();
    updatePlus();
    emit();
  }

  function applyBar(next: Bar) {
    const el = bodyRef.current;
    if (!el) return;
    const href = normalizeUrl(next.href);
    if (!href) return toast(next.mode === "image" ? "Paste an image address that starts with https://" : "That doesn't look like a web address");
    if (next.mode === "link") {
      if (next.target) next.target.setAttribute("href", href);
      else if (next.range) {
        el.focus({ preventScroll: true });
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(next.range);
        document.execCommand("createLink", false, href);
        sel?.collapseToEnd();
      }
    } else if (next.mode === "image") {
      const fig = fromHtml(imageBlockHtml(href));
      if (next.block && el.contains(next.block)) {
        if (next.replace) next.block.replaceWith(fig);
        else next.block.after(fig);
      } else el.append(fig);
      const p = fromHtml(`<p><br></p>`);
      fig.after(p);
      el.focus({ preventScroll: true });
      placeCaret(p, false);
    } else {
      next.target.setAttribute("href", href);
      next.target.textContent = next.label.trim() || "Read more";
    }
    setBar(null);
    emit();
  }

  function removeLink(target: HTMLAnchorElement) {
    if (target.hasAttribute("data-button")) target.closest("p")?.remove();
    else target.replaceWith(...Array.from(target.childNodes));
    setBar(null);
    emit();
  }

  const lists = audiences.filter((a) => a.group === "lists");
  const stages = audiences.filter((a) => a.group === "stages");
  const tags = audiences.filter((a) => a.group === "tags");
  const current = audiences.find((a) => a.id === audience);

  return (
    <div className="rounded-xl bg-white shadow-[var(--sh-o-panel)]">
      <Row label="Subject" first>
        <span className="flex min-w-0 items-center gap-1">
          <input
            ref={subjectRef}
            value={subject}
            readOnly={readOnly}
            onChange={(e) => onSubject(e.target.value)}
            placeholder="Write a subject"
            maxLength={200}
            className="h-11 w-full min-w-0 bg-transparent text-[13px] font-medium text-[var(--o-ink)] outline-none placeholder:text-[var(--o-ink-4)]"
          />
          {!readOnly && <SubjectIdeas onSuggest={onSuggest} onPick={onSubject} />}
        </span>
      </Row>
      <Row label="Preview text">
        <input
          ref={previewRef}
          value={preview}
          readOnly={readOnly}
          onChange={(e) => onPreview(e.target.value)}
          placeholder="Shown after the subject in inboxes"
          maxLength={300}
          className="h-11 w-full min-w-0 bg-transparent text-[13px] text-[var(--o-ink)] outline-none placeholder:text-[var(--o-ink-4)]"
        />
      </Row>
      <Row label="From">
        <input
          value={from}
          readOnly={readOnly}
          onChange={(e) => onFrom(e.target.value)}
          placeholder="Name <you@example.com>"
          spellCheck={false}
          maxLength={200}
          className="h-11 w-full min-w-0 bg-transparent text-[13px] text-[var(--o-ink)] outline-none placeholder:text-[var(--o-ink-4)]"
        />
      </Row>
      <Row label="To">
        <span className="relative flex min-w-0 items-center">
          <select
            value={audience}
            disabled={readOnly}
            onChange={(e) => onAudience(e.target.value)}
            aria-label="Audience"
            className="h-11 w-full min-w-0 cursor-pointer appearance-none bg-transparent pr-6 text-[13px] text-[var(--o-ink)] outline-none disabled:cursor-default disabled:opacity-100"
          >
            {!current && <option value={audience}>{audience}</option>}
            <optgroup label="Lists">
              {lists.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} · {formatNumber(a.count)}
                </option>
              ))}
            </optgroup>
            {stages.length > 0 && (
              <optgroup label="Stages">
                {stages.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} · {formatNumber(a.count)}
                  </option>
                ))}
              </optgroup>
            )}
            {tags.length > 0 && (
              <optgroup label="Tags">
                {tags.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} · {formatNumber(a.count)}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {!readOnly && <CaretDown size={14} className="pointer-events-none absolute right-0 text-[var(--o-ink-3)]" />}
          {current && <span className="sr-only">{current.description}</span>}
        </span>
      </Row>

      {!readOnly && (
        <div role="toolbar" aria-label="Formatting" className="flex h-10 items-center gap-0.5 overflow-x-auto px-3 shadow-[inset_0_-1px_0_var(--o-line)] no-scrollbar">
          <Tool icon={TextB} label="Bold" on={active.has("bold")} run={() => format("bold")} />
          <Tool icon={TextItalic} label="Italic" on={active.has("italic")} run={() => format("italic")} />
          <Tool icon={TextUnderline} label="Underline" on={active.has("underline")} run={() => format("underline")} />
          <span aria-hidden className="mx-1 h-4 w-px bg-[var(--o-line-2)]" />
          <Tool icon={TextHTwo} label="Heading" on={active.has("h2")} run={() => format("h2")} />
          <Tool icon={ListBullets} label="Bulleted list" on={active.has("insertUnorderedList")} run={() => format("insertUnorderedList")} />
          <Tool icon={Quotes} label="Quote" on={active.has("blockquote")} run={() => format("quote")} />
          <span aria-hidden className="mx-1 h-4 w-px bg-[var(--o-line-2)]" />
          <Tool icon={LinkSimple} label="Link" run={() => format("link")} />
          <Tool icon={ImageIcon} label="Image" run={() => format("image")} />
          <span className="ml-auto hidden pl-3 text-xs whitespace-nowrap text-[var(--o-ink-4)] sm:block">
            Type <kbd className="font-mono">/</kbd> for blocks
          </span>
        </div>
      )}

      {bar && !readOnly && (
        <AddressBar
          key={bar.mode + ("target" in bar && bar.target ? "edit" : "new")}
          bar={bar}
          onApply={applyBar}
          onRemove={"target" in bar && bar.target ? () => removeLink(bar.target!) : undefined}
          onClose={() => setBar(null)}
        />
      )}

      <div ref={wrapRef} className="relative">
        <div
          ref={bodyRef}
          role="textbox"
          aria-multiline="true"
          aria-label="Email body"
          aria-readonly={readOnly}
          contentEditable={!readOnly}
          suppressContentEditableWarning
          spellCheck
          onInput={onInput}
          onKeyDown={onKeyDown}
          onClick={onBodyClick}
          onFocus={() => document.execCommand("defaultParagraphSeparator", false, "p")}
          onBlur={() => setPlusTop(null)}
          className={cn(
            "min-h-[420px] px-6 py-8 text-[16px] leading-7 text-[var(--o-ink)] outline-none sm:px-10",
            "[&_figure]:cursor-default [&_a]:cursor-pointer",
            EMAIL_PROSE,
          )}
          dangerouslySetInnerHTML={{ __html: body }}
        />

        {plusTop !== null && !menu && !readOnly && (
          <button
            type="button"
            aria-label="Add a block"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => plusBlock.current && openMenu("plus", plusBlock.current)}
            className="absolute left-0 grid size-7 animate-fade-in place-items-center rounded-full bg-white text-[var(--o-ink-3)] shadow-border transition-[scale,background-color,color] duration-150 hover:scale-110 hover:bg-[#171717] hover:text-white sm:left-[6px]"
            style={{ top: plusTop }}
          >
            <Plus size={14} weight="bold" />
          </button>
        )}

        {menu && (
          <SlashMenu
            ref={menuRef}
            options={options}
            index={menu.index}
            top={menu.top}
            left={menu.left}
            query={menu.query}
            onPoint={(i) => setMenu((m) => (m ? { ...m, index: i } : m))}
            onPick={pick}
          />
        )}

        <footer className="border-t border-[var(--o-line)] px-6 py-5 text-center text-xs leading-5 text-[var(--o-ink-3)] sm:px-10">
          {footer.postalAddress || <span className="text-[var(--o-warn)]">No postal address yet. Add one in Settings.</span>}
          <br />
          {footer.note}{" "}
          <span className="underline decoration-[var(--o-ink-4)] underline-offset-2">Unsubscribe</span>
        </footer>
      </div>
    </div>
  );
}

function Row({ label, first, children }: { label: string; first?: boolean; children: ReactNode }) {
  return (
    <label
      className={cn(
        "grid min-h-11 grid-cols-[6rem_1fr] items-center px-4 shadow-[inset_0_-1px_0_var(--o-line)] transition-colors focus-within:bg-[var(--o-fill)]",
        first && "rounded-t-xl",
      )}
    >
      <span className="text-[13px] text-[var(--o-ink-3)]">{label}</span>
      {children}
    </label>
  );
}

/** Sparkle button beside the subject: five AI subject lines to pick from. */
function SubjectIdeas({ onSuggest, onPick }: { onSuggest: () => Promise<{ options: string[] } | { error: string }>; onPick: (v: string) => void }) {
  const [state, setState] = useState<{ loading: boolean; options: string[] | null }>({ loading: false, options: null });
  const ref = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setState((s) => ({ ...s, options: null })), []);
  const { toast } = useToast();
  useDismiss(state.options !== null, [ref], close);

  async function run() {
    if (state.loading) return;
    setState({ loading: true, options: null });
    const res = await onSuggest();
    if ("error" in res) {
      toast(res.error);
      setState({ loading: false, options: null });
    } else setState({ loading: false, options: res.options });
  }

  return (
    <span ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          run();
        }}
        aria-label="Suggest subject lines"
        title="Suggest subject lines"
        className="grid size-7 place-items-center rounded-md text-[#00824d] transition-colors hover:bg-[var(--o-hover)]"
      >
        {state.loading ? <CircleNotch size={15} className="animate-spin" /> : <Sparkle size={15} weight="fill" />}
      </button>
      {state.options && (
        <div
          role="menu"
          className="absolute top-full right-0 z-30 mt-1 w-[min(420px,80vw)] animate-pop rounded-xl bg-white p-1.5 shadow-[var(--sh-o-menu)] [--gap:0ms]"
        >
          <p className="flex items-center gap-1.5 px-2 pt-1 pb-1.5 text-xs font-medium text-[#00824d]">
            <Sparkle size={12} weight="fill" />
            Subject ideas
          </p>
          {state.options.map((o) => (
            <button
              key={o}
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.preventDefault();
                onPick(o);
                close();
              }}
              className="block w-full rounded-lg px-2 py-1.5 text-left text-[13px] text-[var(--o-ink)] hover:bg-[var(--o-hover)]"
            >
              {o}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

const BAR_FIELD =
  "h-7 min-w-0 rounded-[8px] bg-[var(--o-field)] px-2 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]";

function AddressBar({ bar, onApply, onRemove, onClose }: { bar: Bar; onApply: (b: Bar) => void; onRemove?: () => void; onClose: () => void }) {
  const [href, setHref] = useState(bar.href);
  const [label, setLabel] = useState(bar.mode === "button" ? bar.label : "");
  const submit = () => onApply(bar.mode === "button" ? { ...bar, href, label } : ({ ...bar, href } as Bar));
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    } else if (e.key === "Escape") onClose();
  };
  const title = bar.mode === "image" ? "Image" : bar.mode === "button" ? "Button" : "Link";
  return (
    <div className="flex min-h-10 flex-wrap items-center gap-2 bg-[var(--o-fill)] px-3 py-1.5 shadow-[inset_0_-1px_0_var(--o-line)]">
      <span className="text-xs font-medium text-[var(--o-ink-3)]">{title}</span>
      {bar.mode === "button" && (
        <input aria-label="Button text" value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={onKey} placeholder="Button text" className={cn(BAR_FIELD, "w-32")} />
      )}
      <input
        autoFocus
        aria-label={bar.mode === "image" ? "Image address" : "Link address"}
        value={href}
        onChange={(e) => setHref(e.target.value)}
        onKeyDown={onKey}
        placeholder={bar.mode === "image" ? "https://…/image.png" : "https://"}
        className={cn(BAR_FIELD, "flex-1")}
      />
      <button type="button" onClick={submit} className="h-7 rounded-[8px] bg-[#171717] px-2.5 text-xs font-medium text-white hover:bg-[#171717]/85">
        {bar.mode === "image" ? "Insert" : "Apply"}
      </button>
      {onRemove && (
        <button type="button" onClick={onRemove} className="h-7 rounded-[8px] px-2 text-xs font-medium text-[var(--o-bad)] hover:bg-[var(--o-hover)]">
          Remove
        </button>
      )}
      <button type="button" onClick={onClose} aria-label="Close" className="grid size-7 place-items-center rounded-[8px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)]">
        <X size={13} />
      </button>
    </div>
  );
}

function Tool({ icon: Glyph, label, on, run }: { icon: Icon; label: string; on?: boolean; run: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      onMouseDown={(e) => e.preventDefault()}
      onClick={run}
      className={cn(
        "grid size-7 shrink-0 place-items-center rounded-md text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]",
        on && "bg-[var(--o-fill)] text-[var(--o-ink)]",
      )}
    >
      <Glyph size={16} weight={on ? "bold" : "regular"} />
    </button>
  );
}

function SlashMenu({
  ref,
  options,
  index,
  top,
  left,
  query,
  onPoint,
  onPick,
}: {
  ref: RefObject<HTMLDivElement | null>;
  options: Option[];
  index: number;
  top: number;
  left: number;
  query: string;
  onPoint: (i: number) => void;
  onPick: (o: Option) => void;
}) {
  const blocks = options.filter((o) => o.kind === "block");
  const fields = options.filter((o) => o.kind === "field");
  return (
    <div
      ref={ref}
      role="listbox"
      aria-label="Insert a block"
      className="absolute z-20 w-[360px] max-w-[calc(100%-16px)] origin-top-left animate-pop rounded-xl bg-white p-2 shadow-[var(--sh-o-menu)] [--gap:0ms]"
      style={{ top, left }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {options.length === 0 ? (
        <p className="px-2 py-2 text-[13px] text-[var(--o-ink-3)]">Nothing matches “{query}”</p>
      ) : (
        <>
          {blocks.length > 0 && (
            <div role="group" aria-label="Blocks" className="grid grid-cols-5 gap-0.5">
              {blocks.map((o) => {
                const i = options.indexOf(o);
                const Glyph = o.icon;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="option"
                    aria-selected={i === index}
                    onPointerMove={() => onPoint(i)}
                    onClick={() => onPick(o)}
                    className={cn(
                      "flex min-w-0 flex-col items-center gap-1 rounded-lg p-2 text-[11px] leading-tight text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-hover)]",
                      i === index && "bg-[var(--o-hover)] text-[var(--o-ink)]",
                    )}
                  >
                    <span className="grid size-8 place-items-center rounded-md border border-[var(--o-line-2)] bg-white text-[var(--o-ink-3)]">
                      <Glyph size={16} />
                    </span>
                    <span className="max-w-full truncate">{o.label}</span>
                  </button>
                );
              })}
            </div>
          )}
          {fields.length > 0 && (
            <div className={cn("px-1.5 pb-1", blocks.length > 0 && "mt-2 border-t border-[var(--o-line)] pt-2")}>
              <p className="px-0.5 pb-1.5 text-xs font-medium text-[var(--o-ink-3)]">Personalize</p>
              <div className="flex flex-wrap gap-1.5">
                {fields.map((o) => {
                  const i = options.indexOf(o);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      role="option"
                      aria-selected={i === index}
                      onPointerMove={() => onPoint(i)}
                      onClick={() => onPick(o)}
                      className={cn(
                        "rounded-md bg-[var(--o-fill)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-nav-on)]",
                        i === index && "bg-[var(--o-nav-on)] text-[var(--o-ink)] ring-2 ring-[var(--o-accent)]/30",
                      )}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
