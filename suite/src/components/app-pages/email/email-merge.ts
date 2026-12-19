/**
 * Merge tags shared by the composer (client) and the email renderer (server). Pure string code:
 * no DOM, no server imports.
 *
 * Syntax: `{{first_name}}` or `{{first_name|fallback}}`. In the composer body a tag is an inline pill
 * `<span data-merge="first_name" data-fallback="…">`; the renderer turns pills back into text tags.
 */

export const MERGE_FIELDS = ["first_name", "last_name", "company", "email", "city"] as const;
export type MergeField = (typeof MERGE_FIELDS)[number];

/** Used when a tag has no `|fallback` and the contact has no value. */
export const DEFAULT_FALLBACKS: Record<MergeField, string> = {
  first_name: "there",
  last_name: "",
  company: "your team",
  email: "",
  city: "",
};

export type MergeContact = {
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  email: string;
  city?: string | null;
};

const TAG_RE = /\{\{\s*([a-zA-Z_]+)\s*(?:\|\s*([^}]*?)\s*)?\}\}/g;
const PILL_RE = /<span\b[^>]*\bdata-merge="([a-zA-Z_]+)"[^>]*>[\s\S]*?<\/span>/g;

export function isMergeField(key: string): key is MergeField {
  return (MERGE_FIELDS as readonly string[]).includes(key);
}

/** Composer pills → plain `{{tag}}` / `{{tag|fallback}}` text. */
export function pillsToTags(html: string): string {
  return html.replace(PILL_RE, (whole, key: string) => {
    const fb = /\bdata-fallback="([^"]*)"/.exec(whole)?.[1];
    return fb ? `{{${key}|${fb}}}` : `{{${key}}}`;
  });
}

export type MergeTagInfo = { key: string; fallback: string | null; known: boolean };

/** Every merge tag in a body (pills and typed tags). */
export function findMergeTags(html: string): MergeTagInfo[] {
  const text = pillsToTags(html);
  const out: MergeTagInfo[] = [];
  for (const m of text.matchAll(TAG_RE)) {
    const key = m[1].toLowerCase();
    out.push({ key, fallback: m[2] !== undefined ? m[2] : null, known: isMergeField(key) });
  }
  return out;
}

function valueOf(key: MergeField, c: MergeContact): string {
  switch (key) {
    case "first_name":
      return c.firstName?.trim() ?? "";
    case "last_name":
      return c.lastName?.trim() ?? "";
    case "company":
      return c.company?.trim() ?? "";
    case "email":
      return c.email;
    case "city":
      return c.city?.trim() ?? "";
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * Replaces merge tags with the contact's values (or the fallback). In `html` mode the input is HTML:
 * fallbacks are read as HTML text and every inserted value is escaped. Unknown tags render empty.
 * With `contact` null, tags resolve to their fallbacks (web version, previews without a contact).
 */
export function applyMergeTags(input: string, contact: MergeContact | null, mode: "html" | "text" = "html"): string {
  return pillsToTags(input).replace(TAG_RE, (_, rawKey: string, fallback: string | undefined) => {
    const key = rawKey.toLowerCase();
    if (!isMergeField(key)) return "";
    const value = contact ? valueOf(key, contact) : "";
    const fb = fallback !== undefined ? (mode === "html" ? decodeEntities(fallback) : fallback) : DEFAULT_FALLBACKS[key];
    const out = value || fb;
    return mode === "html" ? escapeHtml(out) : out;
  });
}
