import "server-only";
import { HTMLElement, NodeType, parse } from "node-html-parser";
import { sanitizePostHtml } from "./sanitize";

/**
 * Turns a stored post body into what the public blog renders: re-sanitized HTML segments, with
 * editor-only cards handled — "Email content" cards are dropped, "Button" cards become a link to
 * the signup form and every "Signup" card becomes a real signup form (the page renders a
 * `signup` segment there).
 */

export type BodySegment = { type: "html"; html: string } | { type: "signup" };

function escapeText(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function blogBody(html: string): BodySegment[] {
  const root = parse(sanitizePostHtml(html), { comment: false });
  const out: BodySegment[] = [];
  let buf = "";
  const flush = () => {
    if (buf.trim()) out.push({ type: "html", html: buf });
    buf = "";
  };
  for (const node of root.childNodes) {
    if (node.nodeType === NodeType.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const card = el.getAttribute("data-card");
      if (card === "email") continue;
      if (card === "signup") {
        flush();
        out.push({ type: "signup" });
        continue;
      }
      if (card === "button") {
        const label = escapeText(el.text.trim() || "Subscribe");
        buf += `<div data-card="button" class="flex justify-center py-2"><a href="#subscribe" class="blog-button">${label}</a></div>`;
        continue;
      }
    }
    buf += node.toString();
  }
  flush();
  return out;
}
