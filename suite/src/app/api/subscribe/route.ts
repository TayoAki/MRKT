import { createHash, randomBytes } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { runDueJobs } from "@/server/jobs/queue";
import { safePath, subscribe } from "@/server/site/subscribe";

/**
 * Public newsletter signup for the blog (and any page running the tracking snippet).
 *
 *   POST /api/subscribe  (form post or JSON)  email, name?, path?, visitorId?
 *
 * Form posts are redirected back to `path?subscribed=1#subscribe`; JSON callers get
 * `{ ok: true }` or `{ error }`. Requests are rate-limited per IP in memory (the IP itself is
 * never stored, only a salted hash in this process).
 */

const schema = z.object({
  email: z.string().trim().max(254).email("Enter a valid email address."),
  name: z.string().trim().max(100).optional(),
  path: z.string().max(500).optional(),
  visitorId: z
    .string()
    .regex(/^[A-Za-z0-9_-]{4,100}$/)
    .optional()
    .catch(undefined),
  /** Honeypot: real people never fill this hidden field. */
  website: z.string().max(500).optional(),
});

const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 8;
const g = globalThis as unknown as { __mrktSubscribeHits?: Map<string, { n: number; reset: number }>; __mrktSubscribeSalt?: string };
const hits = (g.__mrktSubscribeHits ??= new Map());
const salt = (g.__mrktSubscribeSalt ??= randomBytes(16).toString("hex"));

function clientKey(request: Request): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  return createHash("sha256").update(salt + ip).digest("hex").slice(0, 32);
}

function limited(key: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  const entry = hits.get(key);
  if (!entry || entry.reset < now) {
    hits.set(key, { n: 1, reset: now + WINDOW_MS });
    return false;
  }
  entry.n += 1;
  return entry.n > MAX_PER_WINDOW;
}

function back(path: string, params: Record<string, string>): Response {
  const qs = new URLSearchParams(params).toString();
  return new Response(null, { status: 303, headers: { Location: `${path}?${qs}#subscribe`, "Cache-Control": "no-store" } });
}

export async function POST(request: Request): Promise<Response> {
  const type = request.headers.get("content-type") ?? "";
  const isJson = type.includes("application/json");
  let raw: Record<string, unknown> = {};
  try {
    if (isJson) {
      const body = await request.json();
      if (body && typeof body === "object" && !Array.isArray(body)) raw = body as Record<string, unknown>;
    } else if (type.includes("form")) {
      const form = await request.formData();
      for (const [k, v] of form.entries()) if (typeof v === "string") raw[k] = v;
    } else {
      return Response.json({ error: "Send the form as JSON or a form post." }, { status: 415 });
    }
  } catch {
    return isJson ? Response.json({ error: "The request body is not valid JSON." }, { status: 400 }) : back("/blog", { subscribe_error: "invalid" });
  }
  // Empty optional fields from HTML forms arrive as "".
  for (const k of ["name", "path", "visitorId", "website"]) if (raw[k] === "") delete raw[k];
  const path = safePath(typeof raw.path === "string" ? raw.path : null);

  if (limited(clientKey(request))) {
    return isJson
      ? Response.json({ error: "Too many signups from this network. Try again in a few minutes." }, { status: 429 })
      : back(path, { subscribe_error: "rate" });
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const message = parsed.error.issues.find((i) => i.path[0] === "email") ? "Enter a valid email address." : "Check the form and try again.";
    return isJson ? Response.json({ error: message }, { status: 422 }) : back(path, { subscribe_error: "invalid" });
  }
  const input = parsed.data;

  // Bots that fill the honeypot get the same answer as everyone else, and nothing is stored.
  if (!input.website) {
    try {
      const result = await subscribe({ email: input.email, name: input.name, path, visitorId: input.visitorId });
      if (!result.alreadySubscribed) after(() => runDueJobs().catch((err) => console.error("[subscribe] jobs", err)));
    } catch (err) {
      console.error("[subscribe]", err);
      return isJson ? Response.json({ error: "Something went wrong. Try again." }, { status: 500 }) : back(path, { subscribe_error: "server" });
    }
  }
  return isJson ? Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } }) : back(path, { subscribed: "1" });
}
