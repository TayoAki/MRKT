import "server-only";
import { and, eq, gte, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { goals, pageviews, people } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { getSettings } from "@/server/settings";
import { zonedParts, zonedTime } from "@/lib/datetime";
import { isSameSite, referrerDomain } from "./referrer";
import { isBot, parseUserAgent } from "./ua";

/**
 * Ingestion for the public tracker endpoints (/api/collect, /api/identify).
 * Cookie-free: visitors are random ids from the tracker's localStorage. IP addresses are never
 * read or stored; country/city only come from proxy headers when a CDN sets them.
 */

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

export const MAX_BODY = 16_384;

/** Strips control characters, trims and caps a string. */
function clean(v: string | null | undefined, max: number): string | null {
  if (v == null) return null;
  const s = v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
  return s || null;
}

/** "/blog/post?utm_source=x#top" or a full URL → "/blog/post". */
export function normalizePath(raw: string): string {
  let p = raw.trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(p)) {
    try {
      p = new URL(p).pathname;
    } catch {
      p = "/";
    }
  }
  p = p.split(/[?#]/)[0] || "/";
  if (!p.startsWith("/")) p = `/${p}`;
  // Collapse duplicate slashes, drop a trailing slash (except the root).
  p = p.replace(/\/{2,}/g, "/");
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return clean(p, 500) ?? "/";
}

const ID = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, "Invalid id");
const SHORT = (max: number) => z.string().max(2048).transform((v) => clean(v, max)).nullish();

export const collectSchema = z
  .object({
    type: z.enum(["pageview", "event"]).default("pageview"),
    site: z.string().min(1).max(64),
    visitorId: ID,
    sessionId: ID,
    hostname: z.string().max(253).nullish(),
    path: z.string().min(1).max(2048),
    title: SHORT(300),
    referrer: z.string().max(2048).nullish(),
    utm: z.object({ source: SHORT(100), medium: SHORT(100), campaign: SHORT(100) }).partial().nullish(),
    name: z.string().max(100).nullish(),
    props: z
      .record(z.string().min(1).max(50), z.union([z.string().max(500), z.number().finite(), z.boolean()]))
      .refine((r) => Object.keys(r).length <= 30, "Too many properties")
      .nullish(),
  })
  .refine((d) => d.type !== "event" || !!clean(d.name, 100), { message: "Events need a name", path: ["name"] });

export type CollectInput = z.infer<typeof collectSchema>;

export const identifySchema = z.object({
  site: z.string().min(1).max(64).optional(),
  visitorId: ID,
  email: z.email().max(254),
  path: z.string().max(2048).optional(),
});

const BAD_COUNTRIES = new Set(["XX", "T1", "A1", "A2", "O1", "EU", "AP"]);

/** Country (ISO code) and city from CDN/proxy headers, when present. */
function geoFrom(headers: Headers): { country: string | null; city: string | null } {
  const raw = (headers.get("cf-ipcountry") ?? headers.get("x-vercel-ip-country") ?? headers.get("x-country-code") ?? "").trim().toUpperCase();
  const country = /^[A-Z]{2}$/.test(raw) && !BAD_COUNTRIES.has(raw) ? raw : null;
  let city = headers.get("x-vercel-ip-city") ?? headers.get("cf-ipcity") ?? headers.get("x-city");
  if (city) {
    try {
      city = decodeURIComponent(city);
    } catch {
      /* keep raw */
    }
  }
  return { country, city: country ? clean(city, 100) : null };
}

export type CollectResult = { status: "stored"; id: string } | { status: "ignored"; reason: string } | { status: "invalid"; error: string };

/** Validates and stores one tracker hit. Returns what happened (the endpoint answers 202 either way). */
export async function collect(body: unknown, headers: Headers): Promise<CollectResult & { link?: () => Promise<void> }> {
  const ua = headers.get("user-agent");
  if (isBot(ua)) return { status: "ignored", reason: "bot" };
  if (headers.get("dnt") === "1") return { status: "ignored", reason: "dnt" };

  const parsed = collectSchema.safeParse(body);
  if (!parsed.success) return { status: "invalid", error: parsed.error.issues[0]?.message ?? "Invalid payload" };
  const d = parsed.data;

  const settings = await getSettings();
  if (d.site !== settings.trackingSiteId) return { status: "invalid", error: "Unknown site" };

  const path = normalizePath(d.path);
  const hostname = d.hostname ? referrerDomain(d.hostname) : null;
  let referrer = referrerDomain(d.referrer);
  if (referrer && (isSameSite(referrer, settings.siteDomain) || (hostname && isSameSite(referrer, hostname)))) referrer = null;
  const { browser, os, device } = parseUserAgent(ua ?? "");
  const { country, city } = geoFrom(headers);
  const name = d.type === "event" ? clean(d.name, 100) : null;

  const db = await getDb();
  const [row] = await db
    .insert(pageviews)
    .values({
      visitorId: d.visitorId,
      sessionId: d.sessionId,
      type: d.type,
      name,
      path,
      title: d.type === "pageview" ? (d.title ?? null) : null,
      referrer,
      utmSource: d.utm?.source ?? null,
      utmMedium: d.utm?.medium ?? null,
      utmCampaign: d.utm?.campaign ?? null,
      browser,
      os,
      device,
      country,
      city,
      props: d.type === "event" && d.props ? d.props : null,
      createdAt: new Date(),
    })
    .returning({ id: pageviews.id, createdAt: pageviews.createdAt });

  return {
    status: "stored",
    id: row.id,
    link: () => linkToTimeline({ id: row.id, at: row.createdAt, visitorId: d.visitorId, type: d.type, path, name, referrer, tz: settings.timezone || "UTC" }),
  };
}

/* ------------------------------------------------------------------ */
/* Identified visitors → CRM timeline                                  */
/* ------------------------------------------------------------------ */

/** Pages worth a timeline entry for a known contact (besides path goals). */
const MEANINGFUL = /^\/(pricing|plans|signup|sign-up|register|demo|book-a-demo|request-demo|contact|contact-sales|talk-to-sales|checkout|trial|start|get-started)(\/|$)/i;

/** Keeps public input from breaking the timeline's **bold** markup. */
const safe = (s: string) => s.replace(/\*/g, "%2A");

/**
 * Writes a timeline entry when an identified visitor does something meaningful: views a key page
 * (pricing, signup, demo, a path goal) for the first time that day, completes an event goal, or
 * makes their first visit of the day. Everything else stays in analytics only.
 */
async function linkToTimeline(hit: {
  id: string;
  at: Date;
  visitorId: string;
  type: "pageview" | "event";
  path: string;
  name: string | null;
  referrer: string | null;
  tz: string;
}): Promise<void> {
  const db = await getDb();
  const [person] = await db.select({ id: people.id }).from(people).where(eq(people.visitorId, hit.visitorId)).limit(1);
  if (!person) return;
  const goalRows = await db.select().from(goals);

  const p = zonedParts(hit.at, hit.tz);
  const dayStart = zonedTime(p.year, p.month, p.day, 0, 0, hit.tz);
  const earlier = await db
    .select({ type: pageviews.type, path: pageviews.path, name: pageviews.name })
    .from(pageviews)
    .where(and(eq(pageviews.visitorId, hit.visitorId), gte(pageviews.createdAt, dayStart), ne(pageviews.id, hit.id)));

  if (hit.type === "event") {
    const goal = goalRows.find((g) => g.type === "event" && g.value === hit.name);
    if (!goal || earlier.some((e) => e.type === "event" && e.name === hit.name)) return;
    await logActivity({
      module: "analytics",
      personId: person.id,
      text: `Completed **${safe(goal.name)}** on **${safe(hit.path)}**`,
      touchLabel: `Completed ${goal.name}`,
      meta: { event: hit.name, path: hit.path, goalId: goal.id },
      at: hit.at,
    });
    return;
  }

  const pathGoal = goalRows.find((g) => g.type === "path" && (g.value.endsWith("*") ? hit.path.startsWith(g.value.slice(0, -1)) : g.value === hit.path));
  const meaningful = MEANINGFUL.test(hit.path) || !!pathGoal;
  const seenToday = earlier.some((e) => e.type === "pageview" && e.path === hit.path);
  const firstToday = !earlier.some((e) => e.type === "pageview");
  const from = hit.referrer ? ` from **${safe(hit.referrer)}**` : "";

  if (meaningful && !seenToday) {
    await logActivity({
      module: "analytics",
      personId: person.id,
      text: `Viewed **${safe(hit.path)}**${from}`,
      touchLabel: `Viewed ${hit.path}`,
      meta: { path: hit.path, referrer: hit.referrer },
      at: hit.at,
    });
  } else if (firstToday) {
    await logActivity({
      module: "analytics",
      personId: person.id,
      text: `Visited **${safe(hit.path)}**${from}`,
      touchLabel: `Visited ${hit.path}`,
      meta: { path: hit.path, referrer: hit.referrer },
      at: hit.at,
    });
  }
}

/**
 * Links a visitor id to an existing CRM person (never creates people) and logs
 * "Identified on <path>" (in bold) when the link is new.
 */
export async function identify(body: unknown): Promise<{ ok: true; linked: boolean } | { ok: false; error: string }> {
  const parsed = identifySchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid payload" };
  const d = parsed.data;
  const settings = await getSettings();
  if (d.site !== undefined && d.site !== settings.trackingSiteId) return { ok: false, error: "Unknown site" };

  const db = await getDb();
  const email = d.email.trim().toLowerCase();
  const [person] = await db
    .select({ id: people.id, visitorId: people.visitorId })
    .from(people)
    .where(sql`lower(${people.email}) = ${email}`)
    .limit(1);
  if (!person) return { ok: true, linked: false };
  if (person.visitorId === d.visitorId) return { ok: true, linked: true };

  const path = normalizePath(d.path ?? "/");
  await db.update(people).set({ visitorId: d.visitorId }).where(eq(people.id, person.id));
  await logActivity({
    module: "analytics",
    personId: person.id,
    text: `Identified on **${safe(path)}**`,
    touchLabel: `Identified on ${path}`,
    meta: { visitorId: d.visitorId, path },
  });
  return { ok: true, linked: true };
}
