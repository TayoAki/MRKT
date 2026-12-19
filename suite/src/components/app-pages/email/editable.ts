/**
 * Small helpers for the two contentEditable surfaces (email composer 7.5, post editor 7.8).
 * Browser-only: call them from event handlers and effects, never during render.
 */

/** Tags that count as a "block" the slash / plus menus can act on. */
const BLOCK_TAGS = new Set(["P", "H1", "H2", "H3", "BLOCKQUOTE", "DIV"]);

/** The top-level block (direct child of `root`, or of a `[data-box]` inside it) holding the caret. */
export function caretBlock(root: HTMLElement | null): HTMLElement | null {
  if (!root) return null;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  let node: Node | null = sel.anchorNode;
  if (!node || !root.contains(node)) return null;
  while (node && node !== root) {
    const parent: Node | null = node.parentNode;
    if (node instanceof HTMLElement && BLOCK_TAGS.has(node.tagName)) {
      const p = parent as HTMLElement | null;
      if (p === root || p?.hasAttribute?.("data-box")) return node;
    }
    node = parent;
  }
  return null;
}

/** True when a block holds no text and no inline atoms (merge tags, buttons). */
export function isEmptyBlock(el: HTMLElement): boolean {
  return (el.textContent ?? "").replace(/\u200b/g, "") === "" && !el.querySelector("[contenteditable=false], img, hr");
}

/** Puts the caret at the start or end of an element. */
export function placeCaret(el: Node, atEnd = true) {
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(!atEnd);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

/** Puts the caret right after a node. */
export function caretAfter(node: Node) {
  const range = document.createRange();
  range.setStartAfter(node);
  range.collapse(true);
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

/** Builds an element from an HTML string. */
export function fromHtml(html: string): HTMLElement {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild as HTMLElement;
}

/** Selects the first whole-word match of `word` inside `root` and scrolls it into view. Returns success. */
export function selectWord(root: HTMLElement, word: string): boolean {
  const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const m = re.exec(n.textContent ?? "");
    if (!m) continue;
    const range = document.createRange();
    range.setStart(n, m.index);
    range.setEnd(n, m.index + m[0].length);
    root.focus({ preventScroll: true });
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    n.parentElement?.scrollIntoView({ block: "center", behavior: "smooth" });
    return true;
  }
  return false;
}

/** Offset of `el` from the top of `container` (walks offsetParents). */
export function offsetWithin(el: HTMLElement, container: HTMLElement): { top: number; left: number } {
  let top = 0;
  let left = 0;
  let node: HTMLElement | null = el;
  while (node && node !== container) {
    top += node.offsetTop;
    left += node.offsetLeft;
    node = node.offsetParent as HTMLElement | null;
  }
  return { top, left };
}
