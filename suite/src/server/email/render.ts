import "server-only";
import { parse, type HTMLElement } from "node-html-parser";
import { applyMergeTags, escapeHtml, pillsToTags, type MergeContact } from "@/components/app-pages/email/email-merge";

/**
 * Turns a composer body into a deliverable email: merge tags, a clean inline-styled template,
 * tracked links, an open pixel, and a footer with the postal address and unsubscribe link.
 */

export type RenderSettings = { postalAddress: string; newsletterName: string; workspaceName: string };

export type RenderInput = {
  subject: string;
  previewText: string;
  bodyHtml: string;
  /** Contact for merge tags; null resolves tags to their fallbacks. */
  contact: MergeContact | null;
  /** The email_sends row id. Null = untracked (tests, previews): no pixel, no link rewriting. */
  sendId: string | null;
  settings: RenderSettings;
  baseUrl: string;
  /** Signs tracked links (required when sendId is set). */
  sign?: (sendId: string, url: string) => string;
  /** One-to-one emails say who they're from instead of "you subscribed to …". */
  direct?: boolean;
};

export type RenderedEmail = { subject: string; html: string; text: string; headers: Record<string, string> };

const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif`;
const INK = "#0e1318";

const STYLES: Record<string, string> = {
  h1: `margin:0 0 16px;font-size:26px;line-height:32px;font-weight:600;letter-spacing:-0.02em;color:${INK}`,
  h2: `margin:28px 0 8px;font-size:20px;line-height:28px;font-weight:600;letter-spacing:-0.01em;color:${INK}`,
  h3: `margin:24px 0 8px;font-size:17px;line-height:24px;font-weight:600;color:${INK}`,
  p: "margin:12px 0",
  ul: "margin:12px 0;padding-left:24px",
  ol: "margin:12px 0;padding-left:24px",
  li: "margin:4px 0",
  blockquote: "margin:16px 0;padding:0 0 0 16px;border-left:2px solid #171717;color:#3d4652",
  hr: "border:0;border-top:1px solid #e3e7ec;margin:24px 0",
  figure: "margin:16px 0",
  img: "max-width:100%;height:auto;border:0;display:block;border-radius:8px",
  a: `color:${INK};text-decoration:underline`,
};
const BUTTON_STYLE =
  "display:inline-block;background:#171717;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-size:14px;line-height:20px;font-weight:500";
const BOX_STYLE = "background:#f2f4f6;border-radius:12px;padding:4px 20px;margin:16px 0";

function addStyle(el: HTMLElement, style: string) {
  const existing = el.getAttribute("style");
  el.setAttribute("style", existing ? `${style};${existing}` : style);
}

function absolute(url: string, base: string): string {
  return url.startsWith("/") && !url.startsWith("//") ? `${base}${url}` : url;
}

/** Cleans composer-only markup and inlines styles. Returns the root to keep editing. */
function prepareBody(html: string, base: string): HTMLElement {
  const root = parse(html, { comment: false });
  // Image placeholders without a real image, and editor-only attributes.
  for (const fig of root.querySelectorAll("figure")) if (!fig.querySelector("img")) fig.remove();
  for (const el of root.querySelectorAll("*")) {
    el.removeAttribute("contenteditable");
    el.removeAttribute("data-focus");
    el.removeAttribute("class");
    el.removeAttribute("spellcheck");
  }
  for (const el of root.querySelectorAll("script, style, iframe, object, embed, form, input, button")) el.remove();
  for (const el of root.querySelectorAll("*")) {
    const tag = el.tagName.toLowerCase();
    if (tag === "a" && el.hasAttribute("data-button")) addStyle(el, BUTTON_STYLE);
    else if (tag === "div" && el.hasAttribute("data-box")) addStyle(el, BOX_STYLE);
    else if (STYLES[tag]) addStyle(el, STYLES[tag]);
    if (tag === "a") {
      const href = el.getAttribute("href");
      if (href) el.setAttribute("href", absolute(href.trim(), base));
      el.setAttribute("target", "_blank");
    }
    if (tag === "img") {
      const src = el.getAttribute("src");
      if (src) el.setAttribute("src", absolute(src.trim(), base));
    }
  }
  return root;
}

/** Body HTML for the website version of a campaign: no merge tags (fallbacks), no editor markup. */
export function webBody(bodyHtml: string, base: string): string {
  const root = parse(applyMergeTags(bodyHtml, null, "html"), { comment: false });
  for (const fig of root.querySelectorAll("figure")) if (!fig.querySelector("img")) fig.remove();
  for (const el of root.querySelectorAll("*")) {
    el.removeAttribute("contenteditable");
    el.removeAttribute("data-focus");
    if (el.tagName === "A" || el.tagName === "IMG") {
      const attr = el.tagName === "A" ? "href" : "src";
      const v = el.getAttribute(attr);
      if (v) el.setAttribute(attr, absolute(v.trim(), base));
    }
  }
  for (const el of root.querySelectorAll("script, style, iframe, object, embed")) el.remove();
  return root.toString().replace(/<p><br><\/p>\s*$/i, "").trim();
}

export function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => {
      const text = label.replace(/<[^>]+>/g, "").trim();
      return text && !href.startsWith("mailto:") ? `${text} (${href.replace(/&amp;/g, "&")})` : text;
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|h1|h2|h3|li|blockquote|div|tr|figure)>/gi, "\n\n")
    .replace(/<li\b[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function unsubscribeUrl(base: string, sendId: string | null): string {
  return `${base}/unsubscribe/${sendId ?? "preview"}`;
}

export function renderEmail(input: RenderInput): RenderedEmail {
  const { baseUrl: base, sendId, settings, contact } = input;
  const subject = applyMergeTags(input.subject, contact, "text").replace(/[\r\n]+/g, " ").trim() || "(no subject)";
  const previewText = applyMergeTags(input.previewText, contact, "text").trim();

  const merged = applyMergeTags(pillsToTags(input.bodyHtml), contact, "html");
  const root = prepareBody(merged, base);
  if (sendId && input.sign) {
    for (const a of root.querySelectorAll("a[href]")) {
      const href = a.getAttribute("href") ?? "";
      if (!/^https?:\/\//i.test(href)) continue;
      a.setAttribute("href", `${base}/api/t/c/${sendId}?u=${encodeURIComponent(href)}&s=${input.sign(sendId, href)}`);
    }
  }
  const body = root.toString().replace(/(<p[^>]*><br><\/p>\s*)+$/i, "");

  const unsub = unsubscribeUrl(base, sendId);
  const pixel = sendId
    ? `<img src="${base}/api/t/o/${sendId}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px;overflow:hidden" />`
    : "";
  const preheader = previewText
    ? `<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#f2f5f8">${escapeHtml(previewText)}${"&#8199;&#65279;&#847; ".repeat(40)}</div>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f2f5f8;-webkit-text-size-adjust:100%">
${preheader}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f2f5f8">
<tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;border:1px solid #e3e7ec">
<tr><td style="padding:36px 40px 28px;font-family:${FONT};font-size:16px;line-height:28px;color:${INK}">
${body}
</td></tr>
</table>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td align="center" style="padding:20px 24px 8px;font-family:${FONT};font-size:12px;line-height:20px;color:#5a6370">
${settings.postalAddress ? `${escapeHtml(settings.postalAddress)}<br>` : ""}${input.direct ? `You are receiving this email from ${escapeHtml(settings.workspaceName)}.` : `You are receiving this because you subscribed to ${escapeHtml(settings.newsletterName || settings.workspaceName)}.`}
<a href="${unsub}" target="_blank" style="color:#5a6370;text-decoration:underline">Unsubscribe</a>
</td></tr>
</table>
${pixel}
</td></tr>
</table>
</body>
</html>`;

  const text = `${htmlToText(body)}\n\n--\n${settings.postalAddress ? `${settings.postalAddress}\n` : ""}Unsubscribe: ${unsub}\n`;
  const headers: Record<string, string> = sendId
    ? { "List-Unsubscribe": `<${base}/unsubscribe/${sendId}/one-click>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" }
    : {};
  return { subject, html, text, headers };
}

/** Size in bytes of the template around an empty body (for the composer's size check). */
export function templateOverheadBytes(settings: RenderSettings, base: string): number {
  const r = renderEmail({
    subject: "",
    previewText: "",
    bodyHtml: "",
    contact: null,
    sendId: "00000000-0000-0000-0000-000000000000",
    settings,
    baseUrl: base,
    sign: () => "x".repeat(32),
  });
  return Buffer.byteLength(r.html, "utf8");
}
