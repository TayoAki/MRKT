/** Default draft, block templates and pre-send analysis for the email composer (SITE_SPEC 7.5). */

export const DEFAULT_SUBJECT = "Spring launch: six tools, one record";
export const DEFAULT_PREVIEW = "What's new in MRKT this month, and one thing we changed our minds about.";

const MERGE = (key: string) => `<span data-merge="${key}" contenteditable="false">{{${key}}}</span>`;

export const DEFAULT_BODY = [
  `<h1>What's new this spring</h1>`,
  `<p>Hi ${MERGE("first_name")}, this month we moved the last of our marketing into one place. Contacts, emails, posts, analytics, keywords and the social calendar now share <a href="https://northwind.studio/blog/six-tools-one-record">one customer record</a>, so a page view and an email open land on the same timeline.</p>`,
  `<p>We also changed our minds about imports. Bring your list from any tool and the new importer maps the fields for you. It is free on every plan, and <a href="https://northwind.studio/docs/import">the guide</a> walks through it in five minutes.</p>`,
  `<p>If you would like a tour for everyone at ${MERGE("company")}, <a href="https://northwind.studio/demo">book a walkthrough</a> and we will show you around.</p>`,
  `<p data-block="button"><a data-button contenteditable="false" href="https://northwind.studio/spring">See what's new</a></p>`,
  `<p><br></p>`,
].join("");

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
  "[&_figure]:my-4",
].join(" ");

export type BlockKind = "text" | "h1" | "h2" | "quote" | "bullets" | "numbers" | "divider" | "image" | "button" | "box";

const IMAGE_SVG = `<svg width="20" height="20" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d="M216 40H40a16 16 0 0 0-16 16v144a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a16 16 0 0 0-16-16Zm0 16v102.75l-26.07-26.06a16 16 0 0 0-22.63 0l-20 20-44-44a16 16 0 0 0-22.62 0L40 149.37V56ZM40 172l52-52 80 80H40Zm176 28h-21.37l-36-36 20-20L216 181.38V200Zm-72-100a12 12 0 1 1 12 12 12 12 0 0 1-12-12Z"/></svg>`;

/** HTML a block menu pick inserts. `focus` marks where the caret goes (the element with data-focus). */
export const BLOCK_HTML: Record<BlockKind, string> = {
  text: `<p data-focus><br></p>`,
  h1: `<h1 data-focus><br></h1>`,
  h2: `<h2 data-focus><br></h2>`,
  quote: `<blockquote data-focus><br></blockquote>`,
  bullets: `<ul><li data-focus><br></li></ul>`,
  numbers: `<ol><li data-focus><br></li></ol>`,
  divider: `<hr>`,
  image: `<figure data-block="image" contenteditable="false"><div class="grid aspect-[2/1] place-items-center gap-1 rounded-xl bg-[linear-gradient(135deg,#e6f6eb,#c4ead2)] text-[13px] font-medium text-[#00824d]"><span class="grid justify-items-center gap-1.5">${IMAGE_SVG}Drop an image, or click to upload</span></div></figure>`,
  button: `<p data-block="button"><a data-button contenteditable="false" href="https://northwind.studio">Read more</a></p>`,
  box: `<div data-box><p data-focus><br></p></div>`,
};

export const SPAM_WORDS = ["free", "guarantee", "risk-free", "act now", "winner", "cash bonus", "100%"];

export type BodyStats = { links: number; merges: number; spam: string[]; sizeKb: number; words: number };

/** Pre-send numbers from the body HTML (string-based, so it runs on the server for the first render). */
export function analyzeBody(html: string): BodyStats {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\{\{[^}]+\}\}/g, " ");
  const links = (html.match(/<a\s[^>]*href=/gi) ?? []).length;
  const merges = (html.match(/data-merge=/g) ?? []).length;
  const spam = SPAM_WORDS.filter((w) => new RegExp(`(^|[^a-z-])${w.replace(/[%]/g, "\\%")}($|[^a-z-])`, "i").test(text));
  const words = text.split(/\s+/).filter(Boolean).length;
  // The body plus the email template, footer and inlined styles (~36.6 KB).
  const sizeKb = Math.round((html.length + 37_500) / 1024);
  return { links, merges, spam, sizeKb, words };
}
