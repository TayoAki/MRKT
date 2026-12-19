import { after } from "next/server";
import { verifyLink } from "@/server/email/signing";
import { isSendId, recordClick } from "@/server/email/tracking";

/**
 * Click tracking (public): /api/t/c/<sendId>?u=<url>&s=<signature>. The signature (HMAC of the send
 * id and the URL) is checked before redirecting, so this can't be used as an open redirect.
 */
export async function GET(request: Request, { params }: { params: Promise<{ sendId: string }> }) {
  const { sendId } = await params;
  const { searchParams } = new URL(request.url);
  const target = searchParams.get("u") ?? "";
  const signature = searchParams.get("s") ?? "";
  let url: URL | null = null;
  try {
    url = new URL(target);
  } catch {}
  if (!url || !/^https?:$/.test(url.protocol) || !isSendId(sendId) || !signature || !(await verifyLink(sendId, target, signature))) {
    return new Response("This link is invalid or has expired.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  after(() => recordClick(sendId, target).catch((err) => console.error("[email] click tracking", err)));
  return new Response(null, { status: 302, headers: { Location: url.toString(), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
