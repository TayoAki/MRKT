import { authenticate, PlatformError } from "@/server/platform/api";
import { SUPPORTED_PROTOCOL_VERSIONS, handleMessage, rpcError } from "@/server/platform/mcp";

/**
 * MCP server (Model Context Protocol, Streamable HTTP transport, stateless).
 * Clients POST JSON-RPC messages and get `application/json` responses; there is no
 * server-initiated SSE stream, so GET answers 405. Auth: `Authorization: Bearer <MRKT API key>`.
 */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Max-Age": "86400",
};

function reply(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { ...CORS, "Cache-Control": "no-store", ...(body === null ? {} : { "Content-Type": "application/json" }), ...extra },
  });
}

export async function POST(request: Request): Promise<Response> {
  let auth;
  try {
    auth = await authenticate(request);
  } catch (err) {
    const message = err instanceof PlatformError ? err.message : "Unauthorized.";
    return reply(rpcError(null, -32001, message), 401, { "WWW-Authenticate": 'Bearer realm="mrkt"' });
  }

  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    return reply(rpcError(null, -32600, "Send JSON-RPC messages with Content-Type: application/json."), 415);
  }

  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return reply(rpcError(null, -32700, "Parse error: the body is not valid JSON."), 400);
  }

  // The version header is required after initialization; initialize itself negotiates in the body.
  const version = request.headers.get("mcp-protocol-version");
  const isInitialize = typeof body === "object" && body !== null && !Array.isArray(body) && (body as { method?: unknown }).method === "initialize";
  if (version && !isInitialize && !SUPPORTED_PROTOCOL_VERSIONS.includes(version)) {
    return reply(rpcError(null, -32600, `Unsupported MCP-Protocol-Version: ${version}. Supported: ${SUPPORTED_PROTOCOL_VERSIONS.join(", ")}.`), 400);
  }

  try {
    if (Array.isArray(body)) {
      if (!body.length) return reply(rpcError(null, -32600, "Invalid Request: empty batch."), 400);
      const responses = [];
      for (const msg of body) {
        const res = await handleMessage(msg, auth);
        if (res) responses.push(res);
      }
      return responses.length ? reply(responses) : reply(null, 202);
    }
    const res = await handleMessage(body, auth);
    return res ? reply(res) : reply(null, 202);
  } catch (err) {
    console.error("[mcp]", err);
    const id = typeof body === "object" && body && "id" in body ? ((body as { id: string | number | null }).id ?? null) : null;
    return reply(rpcError(id, -32603, "Internal error."), 500);
  }
}

function notAllowed(): Response {
  return reply(rpcError(null, -32000, "Method not allowed. This MCP server is stateless: POST JSON-RPC messages to this URL."), 405, { Allow: "POST, OPTIONS" });
}

export const GET = notAllowed;
export const DELETE = notAllowed;
export const PUT = notAllowed;
export const PATCH = notAllowed;

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS });
}
