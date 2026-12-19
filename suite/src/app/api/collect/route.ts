import { after } from "next/server";
import { CORS_HEADERS, MAX_BODY, collect } from "@/server/analytics/collect";

/**
 * Public tracker endpoint: `POST /api/collect` with a JSON body (sent as text/plain by
 * sendBeacon). Open to any origin; it takes no credentials and never stores IP addresses.
 * Answers 202 for stored and deliberately ignored hits (bots, Do Not Track), 400 for bad payloads.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return error("Payload too large", 413);
    const text = await request.text();
    if (text.length > MAX_BODY) return error("Payload too large", 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return error("Body must be JSON", 400);
    }
    const result = await collect(body, request.headers);
    if (result.status === "invalid") return error(result.error, 400);
    if (result.status === "stored" && result.link) {
      const link = result.link;
      after(() => link().catch((err) => console.error("[analytics] timeline link failed", err)));
    }
    return new Response(null, { status: 202, headers: { ...CORS_HEADERS, "X-MRKT-Status": result.status === "ignored" ? `ignored-${result.reason}` : "stored" } });
  } catch (err) {
    console.error("[analytics] collect failed", err);
    return error("Could not record the event", 500);
  }
}

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: CORS_HEADERS });
}
