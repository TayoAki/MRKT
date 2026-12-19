import { unsubscribe } from "@/server/email/tracking";

/**
 * Unsubscribe endpoint (public).
 *   POST with `List-Unsubscribe=One-Click` (RFC 8058, sent by mail clients) → 200, no page.
 *   POST from the confirmation page's form → unsubscribes and shows the confirmation page.
 *   GET → the confirmation page (a link scanner fetching the URL never unsubscribes anyone).
 */

export async function POST(request: Request, { params }: { params: Promise<{ sendId: string }> }) {
  const { sendId } = await params;
  const body = await request.text().catch(() => "");
  const oneClick = /List-Unsubscribe=One-Click/i.test(body);
  const ok = await unsubscribe(sendId, oneClick ? "one-click" : "link");
  if (oneClick) return new Response(ok ? "Unsubscribed" : "Not found", { status: ok ? 200 : 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const page = new URL(`/unsubscribe/${encodeURIComponent(sendId)}`, request.url);
  if (ok) page.searchParams.set("done", "1");
  return Response.redirect(page, 303);
}

export async function GET(request: Request, { params }: { params: Promise<{ sendId: string }> }) {
  const { sendId } = await params;
  return Response.redirect(new URL(`/unsubscribe/${encodeURIComponent(sendId)}`, request.url), 303);
}
