import { CORS_HEADERS, MAX_BODY, identify } from "@/server/analytics/collect";

/**
 * Public tracker endpoint: `POST /api/identify` `{ visitorId, email, path? }` links the anonymous
 * visitor to an existing CRM person (people are never created from analytics). The answer is the
 * same whether or not the email is known, so the endpoint can't be used to probe the CRM.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return error("Payload too large", 413);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return error("Body must be JSON", 400);
    }
    const result = await identify(body);
    if (!result.ok) return error(result.error, 400);
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  } catch (err) {
    console.error("[analytics] identify failed", err);
    return error("Could not identify the visitor", 500);
  }
}

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: CORS_HEADERS });
}
