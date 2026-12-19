import "server-only";
import { createHash, randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { apiKeys } from "@/db/schema";
import { PlatformError } from "./errors";

/**
 * Shared helpers for the REST API (/api/v1) and the MCP server (/api/mcp):
 * API keys, Bearer authentication, JSON errors, body/query validation and pagination.
 */

export { PlatformError } from "./errors";

/* ------------------------------------------------------------------ */
/* API keys                                                            */
/* ------------------------------------------------------------------ */

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const API_KEY_PREFIX = "mrkt_";
const KEY_BODY_LENGTH = 32;

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** A new key: `mrkt_` + 32 random base62 chars. Only the hash and the first 8 chars are stored. */
export function generateApiKey(): { key: string; prefix: string; keyHash: string } {
  let body = "";
  for (let i = 0; i < KEY_BODY_LENGTH; i++) body += BASE62[randomInt(62)];
  const key = API_KEY_PREFIX + body;
  return { key, prefix: key.slice(0, 8), keyHash: hashApiKey(key) };
}

export type ApiPrincipal = { keyId: string; keyName: string; createdBy: string | null };

/** The actor recorded on timeline entries for requests made with this key. */
export function actorOf(auth: ApiPrincipal, via: "api" | "mcp") {
  return { name: auth.keyName, via, userId: auth.createdBy };
}

/** Authenticates `Authorization: Bearer <api key>` and records the key's last use. */
export async function authenticate(request: Request): Promise<ApiPrincipal> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  if (!match) {
    throw new PlatformError(401, "unauthorized", "Send your API key as `Authorization: Bearer <key>`. Create keys in Settings → API keys.");
  }
  const token = match[1];
  if (!token.startsWith(API_KEY_PREFIX) || token.length !== API_KEY_PREFIX.length + KEY_BODY_LENGTH) {
    throw new PlatformError(401, "unauthorized", "That API key is not valid.");
  }
  const db = await getDb();
  const [key] = await db
    .select({ id: apiKeys.id, name: apiKeys.name, createdBy: apiKeys.createdBy, lastUsedAt: apiKeys.lastUsedAt })
    .from(apiKeys)
    .where(eq(apiKeys.keyHash, hashApiKey(token)))
    .limit(1);
  if (!key) throw new PlatformError(401, "unauthorized", "That API key is not valid or has been revoked.");
  const now = new Date();
  // Skip the write when the key was used in the last few seconds (bursts of requests).
  if (!key.lastUsedAt || now.getTime() - key.lastUsedAt.getTime() > 5_000) {
    await db.update(apiKeys).set({ lastUsedAt: now }).where(eq(apiKeys.id, key.id));
  }
  return { keyId: key.id, keyName: key.name, createdBy: key.createdBy };
}

/* ------------------------------------------------------------------ */
/* Responses                                                           */
/* ------------------------------------------------------------------ */

const JSON_HEADERS = { "Cache-Control": "no-store" };

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: JSON_HEADERS });
}

export function apiError(status: number, code: string, message: string, details?: unknown): Response {
  const headers: Record<string, string> = { ...JSON_HEADERS };
  if (status === 401) headers["WWW-Authenticate"] = 'Bearer realm="mrkt"';
  return Response.json({ error: { code, message, ...(details !== undefined ? { details } : {}) } }, { status, headers });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof PlatformError) return apiError(err.status, err.code, err.message, err.details);
  console.error("[api]", err);
  return apiError(500, "internal_error", "Something went wrong on our side. Try again.");
}

/** Human-readable summary of zod issues, e.g. "email: Invalid email address". */
export function describeIssues(error: z.ZodError): { message: string; details: Array<{ path: string; message: string }> } {
  const details = error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message }));
  const first = details[0];
  const message = first ? (first.path ? `${first.path}: ${first.message}` : first.message) : "Invalid input.";
  return { message, details };
}

/** Validates any value against a schema, throwing a PlatformError (422 for bodies, 400 for query strings). */
export function validate<S extends z.ZodType>(schema: S, value: unknown, as: "body" | "query" = "body"): z.output<S> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const { message, details } = describeIssues(parsed.error);
    throw as === "query" ? new PlatformError(400, "invalid_parameter", message, details) : new PlatformError(422, "validation_error", message, details);
  }
  return parsed.data;
}

/** Parses a JSON request body and validates it. */
export async function readJson<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  const type = request.headers.get("content-type") ?? "";
  const text = await request.text();
  if (text && type && !type.includes("json")) {
    throw new PlatformError(415, "unsupported_media_type", "Send the request body as JSON (Content-Type: application/json).");
  }
  let body: unknown = {};
  if (text.trim()) {
    try {
      body = JSON.parse(text);
    } catch {
      throw new PlatformError(400, "invalid_json", "The request body is not valid JSON.");
    }
  }
  return validate(schema, body);
}

/** Validates query-string parameters (single values) against a schema. */
export function readQuery<S extends z.ZodType>(url: URL, schema: S): z.output<S> {
  const raw: Record<string, string> = {};
  for (const [k, v] of url.searchParams) raw[k] = v;
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const { message, details } = describeIssues(parsed.error);
    throw new PlatformError(400, "invalid_parameter", message, details);
  }
  return parsed.data;
}

/* ------------------------------------------------------------------ */
/* Pagination (?limit&offset)                                          */
/* ------------------------------------------------------------------ */

export type PageParams = { limit: number; offset: number };

/** `?limit` (1-200, default 50) and `?offset` (default 0) query parameters. */
export const pageQuery = {
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).max(1_000_000).default(0),
};

/** A "true"/"false" query parameter. */
export const boolQuery = z.enum(["true", "false"]).transform((v) => v === "true");

export function paginated<T>(data: T[], total: number, { limit, offset }: PageParams) {
  const hasMore = offset + data.length < total;
  return { data, pagination: { total, limit, offset, hasMore, nextOffset: hasMore ? offset + data.length : null } };
}

/* ------------------------------------------------------------------ */
/* Route wrapper                                                       */
/* ------------------------------------------------------------------ */

export type ApiContext<P> = { request: Request; url: URL; auth: ApiPrincipal; params: P };

/**
 * Wraps a Route Handler: authenticates the API key, resolves params and turns thrown
 * PlatformErrors (and anything unexpected) into JSON error responses.
 */
export function apiRoute<P extends Record<string, string> = Record<string, never>>(handler: (ctx: ApiContext<P>) => Promise<Response>) {
  return async (request: Request, context: { params: Promise<P> }): Promise<Response> => {
    try {
      const auth = await authenticate(request);
      const params = (context?.params ? await context.params : {}) as P;
      return await handler({ request, url: new URL(request.url), auth, params });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** A 405 handler listing the allowed methods. */
export function methodNotAllowed(allowed: string[]) {
  return async () => {
    const res = apiError(405, "method_not_allowed", `Use ${allowed.join(", ")} on this endpoint.`);
    res.headers.set("Allow", allowed.join(", "));
    return res;
  };
}
