/** Block templates and pre-send analysis for the email composer (SITE_SPEC 7.5). */

import { findMergeTags, type MergeTagInfo } from "./email-merge";

/** Descendant styles for the email body (headings, lists, quotes, merge tags, button and box blocks). */
export const EMAIL_PROSE = [
  "[&_h1]:mt-1 [&_h1]:mb-4 [&_h1]:text-[26px] [&_h1]:leading-[1.25] [&_h1]:font-semibold [&_h1]:tracking-[-0.02em]",
  "[&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:text-[20px] [&_h2]:leading-7 [&_h2]:font-semibold [&_h2]:tracking-[-0.01em]",
  "[&_p]:my-3",
  "[&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_li]:pl-1",
  "[&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-[#171717] [&_blockquote]:pl-4 [&_blockquote]:text-[var(--o-ink-2)]",
  "[&_hr]:my-6 [&_hr]:border-0 [&_hr]:border-t [&_hr]:border-[var(--o-line-2)]",
  "[&_a]:underline [&_a]:decoration-[#9aa2ac] [&_a]:underline-offset-[3px]",
  "[&_[data-button]]:inline-block [&_[data-button]]:rounded-lg [&_[data-button]]:bg-[#171717] [&_[data-button]]:px-4 [&_[data-button]]:py-2 [&_[data-button]]:text-sm [&_[data-button]]:font-medium [&_[data-button]]:text-white [&_[data-button]]:no-underline",
  "[&_[data-merge]]:rounded-md [&_[data-merge]]:bg-[var(--o-fill)] [&_[data-merge]]:px-1.5 [&_[data-merge]]:py-0.5 [&_[data-merge]]:font-mono [&_[data-merge]]:text-[13px] [&_[data-merge]]:text-[var(--o-ink-2)]",
  "[&_[data-box]]:my-4 [&_[data-box]]:rounded-xl [&_[data-box]]:bg-[var(--o-fill)] [&_[data-box]]:px-5 [&_[data-box]]:py-1",
  "[&_figure]:my-4 [&_figure_img]:w-full [&_figure_img]:rounded-xl",
].join(" ");

export type BlockKind = "text" | "h1" | "h2" | "quote" | "bullets" | "numbers" | "divider" | "image" | "button" | "box";

/** HTML a block menu pick inserts. `data-focus` marks where the caret goes. Image and button blocks are built with a URL. */
export const BLOCK_HTML: Record<Exclude<BlockKind, "image" | "button">, string> = {
  text: `<p data-focus><br></p>`,
  h1: `<h1 data-focus><br></h1>`,
  h2: `<h2 data-focus><br></h2>`,
  quote: `<blockquote data-focus><br></blockquote>`,
  bullets: `<ul><li data-focus><br></li></ul>`,
  numbers: `<ol><li data-focus><br></li></ol>`,
  divider: `<hr>`,
  box: `<div data-box><p data-focus><br></p></div>`,
};

function attr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}
function text(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function imageBlockHtml(src: string, alt = ""): string {
  return `<figure data-block="image" contenteditable="false"><img src="${attr(src)}" alt="${attr(alt)}"></figure>`;
}

export function buttonBlockHtml(href: string, label: string): string {
  return `<p data-block="button"><a data-button contenteditable="false" href="${attr(href)}">${text(label)}</a></p>`;
}

export const SPAM_WORDS = ["free", "guarantee", "risk-free", "act now", "winner", "cash bonus", "100%", "click here", "no cost"];

export type LinkInfo = { href: string; host: string | null; valid: boolean };

export type BodyStats = {
  links: LinkInfo[];
  merges: MergeTagInfo[];
  spam: string[];
  /** Rendered size: the body plus the email template around it. */
  sizeKb: number;
  words: number;
};

function decode(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

/** Pre-send numbers from the body HTML (string-based, so it also runs on the server). */
export function analyzeBody(html: string, templateBytes = 0): BodyStats {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\{\{[^}]+\}\}/g, " ");
  const links: LinkInfo[] = [];
  for (const m of html.matchAll(/<a\b[^>]*?\bhref="([^"]*)"/gi)) {
    const href = decode(m[1]).trim();
    let host: string | null = null;
    let valid = false;
    if (/^mailto:[^@\s]+@[^@\s]+$/i.test(href)) valid = true;
    else {
      try {
        const u = new URL(href);
        valid = (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".");
        host = u.host;
      } catch {}
    }
    links.push({ href, host, valid });
  }
  const spam = SPAM_WORDS.filter((w) => new RegExp(`(^|[^a-z-])${w.replace(/[%]/g, "\\%")}($|[^a-z-])`, "i").test(text));
  const words = text.split(/\s+/).filter(Boolean).length;
  const bytes = new TextEncoder().encode(html).length + templateBytes;
  return { links, merges: findMergeTags(html), spam, sizeKb: Math.max(1, Math.round(bytes / 1024)), words };
}
