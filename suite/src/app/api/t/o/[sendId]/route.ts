import { after } from "next/server";
import { recordOpen } from "@/server/email/tracking";

/** Open-tracking pixel (public): a 1×1 transparent GIF that records an open for the send. */

const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

export async function GET(_request: Request, { params }: { params: Promise<{ sendId: string }> }) {
  const { sendId } = await params;
  after(() => recordOpen(sendId).catch((err) => console.error("[email] open tracking", err)));
  return new Response(GIF, {
    headers: {
      "Content-Type": "image/gif",
      "Content-Length": String(GIF.length),
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
    },
  });
}
