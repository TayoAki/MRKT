import "server-only";
import { HTMLElement, NodeType, parse, type Node } from "node-html-parser";

/**
 * Allowlist sanitizer for post bodies (the Koenig-style editor's HTML).
 *
 * Keeps the editor's block elements and cards (`data-card` figures/divs with their Tailwind
 * classes), drops scripts, styles, forms, embeds and every event-handler attribute, and only
 * lets through http(s)/mailto/tel/relative URLs. Unknown elements are unwrapped (their text
 * survives); dangerous ones are removed with their content. Output is re-serialized from the
 * parsed tree, so malformed markup can't smuggle anything through.
 */

const VOID = new Set(["br", "hr", "img"]);

/** Elements kept as-is (with allowed attributes). */
const ALLOWED = new Set([
  "p",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "ul",
  "ol",
  "li",
  "a",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "mark",
  "sub",
  "sup",
  "code",
  "pre",
  "br",
  "hr",
  "figure",
  "figcaption",
  "img",
  "div",
  "span",
  "iframe",
]);

/** Elements removed together with everything inside them. */
const DROP = new Set([
  "script",
  "style",
  "noscript",
  "template",
  "object",
  "embed",
  "applet",
  "frame",
  "frameset",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "option",
  "link",
  "meta",
  "base",
  "title",
  "head",
  "svg",
  "math",
  "audio",
  "video",
  "source",
  "track",
  "canvas",
  "dialog",
]);

/** Tags renamed on the way through (the post title is the page's only h1). */
const RENAME: Record<string, string> = { h1: "h2", h5: "h4", h6: "h4" };

const CARD_IDS = new Set(["image", "gallery", "button", "callout", "toggle", "divider", "signup", "email", "youtube", "bookmark"]);

const GLOBAL_ATTRS = new Set(["class", "data-card"]);
const TAG_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel", "aria-label"]),
  img: new Set(["src", "alt", "title", "width", "height", "loading"]),
  iframe: new Set(["src", "title", "width", "height", "allow", "allowfullscreen"]),
  ol: new Set(["start"]),
  li: new Set(["value"]),
  code: new Set([]),
};

const MAX_DEPTH = 40;

function escapeText(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Returns the URL when it is safe to put in href/src: http(s), mailto, tel or relative.
 * Browsers ignore whitespace and control characters inside a scheme ("java\tscript:"), so those
 * are stripped before the scheme check.
 */
export function safeUrl(raw: string, kind: "href" | "src" = "href"): string | null {
  const url = raw.trim();
  if (!url || url.length > 2048) return null;
  const probe = url.replace(/[\u0000-\u0020\u007f-\u009f]/g, "");
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(probe)?.[1]?.toLowerCase();
  if (scheme) {
    const ok = kind === "href" ? ["http", "https", "mailto", "tel"] : ["http", "https"];
    return ok.includes(scheme) ? url : null;
  }
  // Protocol-relative URLs are fine for images/links; anything else relative is a path or anchor.
  return url;
}

const YOUTUBE_EMBED = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\/[\w-]{6,20}(\?[\w=&;-]*)?$/;

function attrsFor(tag: string, el: HTMLElement): string | null {
  const allowed = TAG_ATTRS[tag];
  const out: string[] = [];
  for (const [rawName, rawValue] of Object.entries(el.attributes)) {
    const name = rawName.toLowerCase();
    const value = String(rawValue ?? "");
    if (!GLOBAL_ATTRS.has(name) && !allowed?.has(name)) continue;
    if (name === "class") {
      const cls = value.replace(/\s+/g, " ").trim();
      if (cls && cls.length <= 1000) out.push(`class="${escapeAttr(cls)}"`);
      continue;
    }
    if (name === "data-card") {
      if (CARD_IDS.has(value)) out.push(`data-card="${value}"`);
      continue;
    }
    if (name === "href") {
      const href = safeUrl(value, "href");
      if (href) out.push(`href="${escapeAttr(href)}"`);
      continue;
    }
    if (name === "src") {
      const src = safeUrl(value, "src");
      if (!src || (tag === "iframe" && !YOUTUBE_EMBED.test(src))) return null;
      out.push(`src="${escapeAttr(src)}"`);
      continue;
    }
    if (name === "target") {
      if (value === "_blank") out.push(`target="_blank"`, `rel="noopener noreferrer"`);
      continue;
    }
    if (name === "rel") continue; // set together with target
    if (name === "width" || name === "height" || name === "start" || name === "value") {
      if (/^\d{1,5}$/.test(value)) out.push(`${name}="${value}"`);
      continue;
    }
    if (name === "allowfullscreen") {
      out.push("allowfullscreen");
      continue;
    }
    if (name === "loading") {
      if (value === "lazy" || value === "eager") out.push(`loading="${value}"`);
      continue;
    }
    // alt, title, allow, aria-label
    out.push(`${name}="${escapeAttr(value.slice(0, 500))}"`);
  }
  if ((tag === "img" || tag === "iframe") && !out.some((a) => a.startsWith("src="))) return null;
  return out.join(" ");
}

function serialize(node: Node, depth: number): string {
  if (node.nodeType === NodeType.TEXT_NODE) return escapeText(node.text);
  if (node.nodeType !== NodeType.ELEMENT_NODE) return "";
  const el = node as HTMLElement;
  const raw = (el.rawTagName ?? "").toLowerCase();
  // The parse root has no tag name: serialize its children.
  if (!raw) return el.childNodes.map((c) => serialize(c, depth)).join("");
  if (DROP.has(raw)) return "";
  const children = () => (depth >= MAX_DEPTH ? escapeText(el.text) : el.childNodes.map((c) => serialize(c, depth + 1)).join(""));
  const tag = RENAME[raw] ?? raw;
  if (!ALLOWED.has(tag)) return children(); // unwrap unknown elements
  const attrs = attrsFor(tag, el);
  if (attrs === null) return ""; // an image or embed without a safe source
  const open = attrs ? `<${tag} ${attrs}>` : `<${tag}>`;
  if (VOID.has(tag)) return open;
  if (tag === "iframe") return `${open}</iframe>`;
  return `${open}${children()}</${tag}>`;
}

/** Removes empty trailing paragraphs the editor keeps for the caret (`<p><br></p>`). */
function trimTail(html: string): string {
  return html.replace(/(\s*<p>(\s|&nbsp;|<br>)*<\/p>\s*)+$/i, "").trim();
}

/** Sanitizes post body HTML for storage and public rendering. */
export function sanitizePostHtml(html: string): string {
  if (!html) return "";
  const root = parse(html, {
    comment: false,
    lowerCaseTagName: true,
    // Raw-text elements: drop their contents (they are removed anyway). `pre` is parsed normally.
    blockTextElements: { script: false, noscript: false, style: false },
  });
  return trimTail(serialize(root, 0));
}

/** Plain text of a post body (for word counts, descriptions and feeds). */
export function htmlToText(html: string): string {
  if (!html) return "";
  const root = parse(html, { comment: false, blockTextElements: { script: false, noscript: false, style: false } });
  // Cards that only exist in the editor or the email don't count as article text.
  for (const el of root.querySelectorAll('[data-card="email"]')) el.remove();
  return root.structuredText.replace(/\s+/g, " ").trim();
}

/** Reading time in minutes at ~225 words per minute (at least 1). */
export function readMinutes(html: string): number {
  const words = htmlToText(html).split(" ").filter(Boolean).length;
  return Math.max(1, Math.round(words / 225));
}
