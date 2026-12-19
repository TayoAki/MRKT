/**
 * Website module constants and pure helpers shared by the editor (client) and the server
 * (`src/server/site/*`). No React, no server imports.
 */

export type PostStatus = "draft" | "scheduled" | "published";

/** Tags offered in the editor before the workspace has its own. */
export const DEFAULT_TAGS = ["Product", "Guides", "Company", "Newsletter", "Customers"];

/** Feature-image presets: soft gradients in the module tints (a cover can also be an image URL). */
export const COVER_GRADIENTS = [
  "linear-gradient(135deg,#fee9f6,#f6c6e4 45%,#e99ccb)",
  "linear-gradient(135deg,#fee9f6,#f7edfd)",
  "linear-gradient(135deg,#edf2fe,#e0f8f3)",
  "linear-gradient(135deg,#ffefd6,#fee9f6)",
  "linear-gradient(135deg,#e6f6eb,#edf2fe)",
  "linear-gradient(160deg,#f7edfd,#edf2fe 60%,#e1f6fd)",
];

/** Slugs the blog routes already use. */
export const RESERVED_SLUGS = new Set(["preview", "rss", "rss-xml", "feed", "page", "tag"]);

/** "How we replaced six tools!" → "how-we-replaced-six-tools" (max 80 chars, word boundary). */
export function slugify(input: string): string {
  const base = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (base.length <= 80) return base;
  const cut = base.slice(0, 80);
  const at = cut.lastIndexOf("-");
  return (at > 40 ? cut.slice(0, at) : cut).replace(/-+$/, "");
}

/** True when `slug` is what the title would produce on its own (optionally with a -2, -3… suffix). */
export function isAutoSlug(slug: string, title: string): boolean {
  const auto = slugify(title) || "untitled";
  return slug === auto || new RegExp(`^${auto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-\\d+$`).test(slug);
}

/** A cover value is either one of the gradients (any CSS gradient) or an http(s) image URL. */
export function coverStyle(cover: string | null | undefined): { backgroundImage: string } | undefined {
  if (!cover) return undefined;
  if (/^(linear|radial|conic)-gradient\(/.test(cover)) return { backgroundImage: cover };
  if (/^https?:\/\//i.test(cover) || cover.startsWith("/")) return { backgroundImage: `url("${cover.replace(/["\\\n\r]/g, "")}")` };
  return undefined;
}

/** Validates a cover value from user input. Returns null when it is neither a preset-like gradient nor an image URL. */
export function normalizeCover(cover: string | null | undefined): string | null {
  const v = (cover ?? "").trim();
  if (!v) return null;
  if (/^(linear|radial)-gradient\([#%,.\sa-z0-9()-]+\)$/i.test(v) && v.length <= 300) return v;
  if (/^https?:\/\/[^\s"'<>\\]+$/i.test(v) && v.length <= 2048) return v;
  return null;
}
