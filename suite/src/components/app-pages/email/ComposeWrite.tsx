"use client";

import {
  CaretDown,
  CursorClick,
  Image as ImageIcon,
  LinkSimple,
  ListBullets,
  ListNumbers,
  Minus,
  Plus,
  Quotes,
  Square,
  TextB,
  TextHOne,
  TextHTwo,
  TextItalic,
  TextT,
  TextUnderline,
  type Icon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { AUDIENCES, SENDER, type AudienceId } from "@/lib/mock/email";
import { useToast } from "@/components/app/Toast";
import { BLOCK_HTML, DEFAULT_BODY, EMAIL_PROSE, type BlockKind } from "./composer-content";
import { caretBlock, fromHtml, isEmptyBlock, offsetWithin, placeCaret } from "./editable";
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
const FIELDS = ["first_name", "company", "city"];

type Option = { kind: "block"; id: BlockKind; label: string; icon: Icon } | { kind: "field"; id: string; label: string };

type MenuState = { mode: "slash" | "plus"; block: HTMLElement; query: string; index: number; top: number; left: number };

export type WriteRefs = {
  subject: RefObject<HTMLInputElement | null>;
  preview: RefObject<HTMLInputElement | null>;
  body: RefObject<HTMLDivElement | null>;
};

/**
 * Write step (SITE_SPEC 7.5): MailCheap header rows, a formatting toolbar, and a contentEditable body
 * with the `/` block menu (5-column tiles + merge-tag pills) and a "+" button beside empty lines.
 */
export function ComposeWrite({
  subject,
  onSubject,
  preview,
  onPreview,
  audience,
  onAudience,
  onBody,
  refs,
}: {
  subject: string;
  onSubject: (v: string) => void;
  preview: string;
  onPreview: (v: string) => void;
  audience: AudienceId;
  onAudience: (v: AudienceId) => void;
  onBody: (html: string) => void;
  refs: WriteRefs;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const plusBlock = useRef<HTMLElement | null>(null);
  const [plusTop, setPlusTop] = useState<number | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [active, setActive] = useState<Set<string>>(() => new Set());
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
    const body = refs.body.current;
    if (body) onBody(body.innerHTML);
  }, [onBody, refs.body]);

  /** Shows the "+" beside the caret's block when that block is an empty paragraph. */
  const updatePlus = useCallback(() => {
    const body = refs.body.current;
    const wrap = wrapRef.current;
    const block = caretBlock(body);
    if (!body || !wrap || !block || block.tagName !== "P" || !isEmptyBlock(block)) {
      plusBlock.current = null;
      setPlusTop(null);
      return;
    }
    plusBlock.current = block;
    setPlusTop(offsetWithin(block, wrap).top + block.offsetHeight / 2 - 14);
  }, [refs.body]);

  const updateActive = useCallback(() => {
    const body = refs.body.current;
    const sel = window.getSelection();
    if (!body || !sel?.anchorNode || !body.contains(sel.anchorNode)) return;
    const next = new Set<string>();
    for (const cmd of ["bold", "italic", "underline", "insertUnorderedList"]) if (document.queryCommandState(cmd)) next.add(cmd);
    const fmt = String(document.queryCommandValue("formatBlock")).toLowerCase();
    if (fmt) next.add(fmt);
    setActive((prev) => (prev.size === next.size && [...next].every((k) => prev.has(k)) ? prev : next));
  }, [refs.body]);

  useEffect(() => {
    const onSel = () => {
      const body = refs.body.current;
      if (!body || document.activeElement !== body) return;
      updatePlus();
      updateActive();
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, [refs.body, updatePlus, updateActive]);

  function openMenu(mode: MenuState["mode"], block: HTMLElement) {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const off = offsetWithin(block, wrap);
    setMenu({ mode, block, query: "", index: 0, top: off.top + block.offsetHeight + 6, left: Math.max(8, off.left - 8) });
  }

  function onInput() {
    const block = caretBlock(refs.body.current);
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
    const body = refs.body.current;
    if (!option || !menu || !body) return;
    const block = menu.block;
    setMenu(null);
    body.focus({ preventScroll: true });
    if (!body.contains(block)) return;
    if (option.kind === "field") {
      block.innerHTML = "";
      const pill = fromHtml(`<span data-merge="${option.id}" contenteditable="false">{{${option.id}}}</span>`);
      const space = document.createTextNode("\u00a0");
      block.append(pill, space);
      placeCaret(space, true);
    } else {
      insertBlock(block, option.id, true);
    }
    updatePlus();
    emit();
  }

  /** Replaces (or follows) `block` with a new block of `kind` and moves the caret into it. */
  function insertBlock(block: HTMLElement, kind: BlockKind, replace: boolean) {
    const el = fromHtml(BLOCK_HTML[kind]);
    const needsTrailing = kind === "divider" || kind === "image" || kind === "button";
    if (replace) block.replaceWith(el);
    else block.after(el);
    let target: HTMLElement | null = el.hasAttribute("data-focus") ? el : el.querySelector<HTMLElement>("[data-focus]");
    if (needsTrailing) {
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

  /** Toolbar: execCommand keeps native undo; mousedown is prevented so the selection stays put. */
  function format(cmd: string) {
    const body = refs.body.current;
    if (!body) return;
    if (document.activeElement !== body) body.focus();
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
        if (!sel || sel.isCollapsed) {
          toast("Select some text to link");
          return;
        }
        document.execCommand("createLink", false, "https://northwind.studio");
        break;
      }
      case "image": {
        const block = caretBlock(body) ?? (body.lastElementChild as HTMLElement | null);
        if (block) insertBlock(block, "image", isEmptyBlock(block));
        break;
      }
      default:
        document.execCommand(cmd);
    }
    updateActive();
    updatePlus();
    emit();
  }

  const audienceOpt = AUDIENCES.find((a) => a.id === audience)!;

  return (
    <div className="rounded-xl bg-white shadow-[var(--sh-o-panel)]">
      <Row label="Subject" first>
        <input
          ref={refs.subject}
          value={subject}
          onChange={(e) => onSubject(e.target.value)}
          placeholder="Write a subject"
          className="h-11 w-full min-w-0 bg-transparent text-[13px] font-medium text-[var(--o-ink)] outline-none placeholder:text-[var(--o-ink-4)]"
        />
      </Row>
      <Row label="Preview text">
        <input
          ref={refs.preview}
          value={preview}
          onChange={(e) => onPreview(e.target.value)}
          placeholder="Shown after the subject in inboxes"
          className="h-11 w-full min-w-0 bg-transparent text-[13px] text-[var(--o-ink)] outline-none placeholder:text-[var(--o-ink-4)]"
        />
      </Row>
      <Row label="From">
        <span className="truncate text-[13px] text-[var(--o-ink)]">
          {SENDER.name} <span className="text-[var(--o-ink-3)]">&lt;{SENDER.email}&gt;</span>
        </span>
      </Row>
      <Row label="To">
        <span className="relative flex min-w-0 items-center">
          <select
            value={audience}
            onChange={(e) => onAudience(e.target.value as AudienceId)}
            aria-label="Audience"
            className="h-11 w-full min-w-0 cursor-pointer appearance-none bg-transparent pr-6 text-[13px] text-[var(--o-ink)] outline-none"
          >
            {AUDIENCES.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label} · {formatNumber(a.count)}
              </option>
            ))}
          </select>
          <CaretDown size={14} className="pointer-events-none absolute right-0 text-[var(--o-ink-3)]" />
          <span className="sr-only">{audienceOpt.description}</span>
        </span>
      </Row>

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

      <div ref={wrapRef} className="relative">
        <div
          ref={refs.body}
          role="textbox"
          aria-multiline="true"
          aria-label="Email body"
          contentEditable
          suppressContentEditableWarning
          spellCheck
          onInput={onInput}
          onKeyDown={onKeyDown}
          onFocus={() => document.execCommand("defaultParagraphSeparator", false, "p")}
          onBlur={() => setPlusTop(null)}
          className={cn(
            "min-h-[420px] px-6 py-8 text-[16px] leading-7 text-[var(--o-ink)] outline-none sm:px-10",
            "[&_figure]:cursor-default",
            EMAIL_PROSE,
          )}
          dangerouslySetInnerHTML={{ __html: DEFAULT_BODY }}
        />

        {plusTop !== null && !menu && (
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
          Northwind Studio · 14 Harbor Street, Portland ME
          <br />
          You are receiving this because you subscribed to Northwind Weekly.{" "}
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
