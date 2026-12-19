import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq, gt, like, lt, or } from "drizzle-orm";
import { getDb } from "@/db";
import { researchCache } from "@/db/schema";
import { getSettings } from "@/server/settings";
import {
  countryDef,
  normalizeKeyword,
  toIntent,
  type CountryCode,
  type KeywordMetrics,
  type LanguageCode,
  type MatchMode,
  type SerpRow,
} from "@/components/app-pages/seo/constants";

/**
 * Keyword data provider: DataForSEO v3 (https://docs.dataforseo.com/v3/).
 *
 * Credentials: DATAFORSEO_LOGIN / DATAFORSEO_PASSWORD env vars, else the workspace settings
 * `dataforseoLogin` / `dataforseoPassword` (Settings → Integrations). Requests use HTTP Basic
 * auth. Without credentials every function here throws `ProviderNotConfiguredError`; callers
 * show "Connect a keyword data provider" instead of numbers.
 *
 * Endpoints (one task per live call):
 *   POST /v3/dataforseo_labs/google/keyword_overview/live     metrics for given keywords
 *   POST /v3/dataforseo_labs/google/keyword_ideas/live        broad-match ideas for a seed
 *   POST /v3/dataforseo_labs/google/keyword_suggestions/live  phrase-match ideas (and questions)
 *   POST /v3/serp/google/organic/live/regular                 live organic results
 *
 * Every response is cached in `research_cache` (key = endpoint + params) for 7 days, so the
 * same search never costs twice in a week.
 */

/** API base. Set DATAFORSEO_API_URL=https://sandbox.dataforseo.com/v3 to try the integration with free sandbox data. */
const API = (process.env.DATAFORSEO_API_URL || "https://api.dataforseo.com/v3").replace(/\/+$/, "");
const CACHE_TTL_MS = 7 * 86_400_000;
const CACHE_PREFIX = "dfs:";

export class ProviderNotConfiguredError extends Error {
  constructor() {
    super("Connect a keyword data provider in Settings to research new keywords.");
    this.name = "ProviderNotConfiguredError";
  }
}

export class ProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProviderError";
  }
}

type Creds = { login: string; password: string };

async function credentials(): Promise<Creds | null> {
  const envLogin = process.env.DATAFORSEO_LOGIN?.trim();
  const envPassword = process.env.DATAFORSEO_PASSWORD?.trim();
  if (envLogin && envPassword) return { login: envLogin, password: envPassword };
  const s = await getSettings();
  const login = String(s.dataforseoLogin ?? "").trim();
  const password = String(s.dataforseoPassword ?? "").trim();
  return login && password ? { login, password } : null;
}

/** Whether a keyword data provider is configured (never exposes the credentials). */
export async function providerConfigured(): Promise<boolean> {
  return (await credentials()) !== null;
}

/* --------------------------------- cache --------------------------------- */

function cacheKey(endpoint: string, params: Record<string, unknown>): string {
  const json = JSON.stringify(params, Object.keys(params).sort());
  // Keep the readable endpoint + keyword in the key (used for "Recent searches"); hash the rest.
  const kw = typeof params.keyword === "string" ? params.keyword : Array.isArray(params.keywords) ? String(params.keywords[0] ?? "") : "";
  return `${CACHE_PREFIX}${endpoint}:${createHash("sha256").update(json).digest("hex").slice(0, 24)}:${kw.slice(0, 80)}`;
}

type CacheEntry<T> = { params: Record<string, unknown>; data: T; fetchedAt: number };

async function cached<T>(endpoint: string, params: Record<string, unknown>, ttlMs: number, load: () => Promise<T>): Promise<{ data: T; fetchedAt: Date }> {
  const db = await getDb();
  const key = cacheKey(endpoint, params);
  const [hit] = await db
    .select()
    .from(researchCache)
    .where(and(eq(researchCache.key, key), gt(researchCache.createdAt, new Date(Date.now() - ttlMs))))
    .limit(1);
  if (hit) {
    const v = hit.value as CacheEntry<T>;
    return { data: v.data, fetchedAt: new Date(v.fetchedAt ?? hit.createdAt.getTime()) };
  }
  const data = await load();
  const now = new Date();
  const value: CacheEntry<T> = { params, data, fetchedAt: now.getTime() };
  await db
    .insert(researchCache)
    .values({ key, value, createdAt: now })
    .onConflictDoUpdate({ target: researchCache.key, set: { value, createdAt: now } });
  // Prune entries well past their lifetime.
  await db.delete(researchCache).where(and(like(researchCache.key, `${CACHE_PREFIX}%`), lt(researchCache.createdAt, new Date(Date.now() - 4 * CACHE_TTL_MS))));
  return { data, fetchedAt: now };
}

/** Keywords searched recently (newest first), from cached idea lookups. */
export async function recentSearches(limit = 6): Promise<string[]> {
  const db = await getDb();
  const rows = await db
    .select({ value: researchCache.value })
    .from(researchCache)
    .where(or(like(researchCache.key, `${CACHE_PREFIX}ideas:%`), like(researchCache.key, `${CACHE_PREFIX}suggestions:%`)))
    .orderBy(desc(researchCache.createdAt))
    .limit(60);
  const out: string[] = [];
  for (const r of rows) {
    const p = (r.value as CacheEntry<unknown>)?.params ?? {};
    const kw = typeof p.keyword === "string" ? p.keyword : Array.isArray(p.keywords) ? String(p.keywords[0] ?? "") : "";
    if (kw && !out.includes(kw)) out.push(kw);
    if (out.length >= limit) break;
  }
  return out;
}

/* --------------------------------- HTTP ---------------------------------- */

/* Response shapes (DataForSEO v3), declared loosely: every field is optional and parsed defensively. */
type DfsTask<R> = { id?: string; status_code?: number; status_message?: string; result?: R[] | null };
type DfsResponse<R> = { status_code?: number; status_message?: string; tasks?: DfsTask<R>[] };

type DfsKeywordItem = {
  keyword?: string;
  keyword_info?: {
    search_volume?: number | null;
    cpc?: number | null;
    competition?: number | null;
    monthly_searches?: { year?: number; month?: number; search_volume?: number | null }[] | null;
  } | null;
  keyword_properties?: { keyword_difficulty?: number | null } | null;
  search_intent_info?: { main_intent?: string | null } | null;
};
type DfsLabsResult = { total_count?: number | null; items_count?: number | null; items?: DfsKeywordItem[] | null; seed_keyword_data?: DfsKeywordItem | null };
type DfsSerpItem = { type?: string; rank_group?: number; rank_absolute?: number; domain?: string; title?: string; url?: string };
type DfsSerpResult = { items?: DfsSerpItem[] | null; se_results_count?: number | null };

async function post<R>(path: string, task: Record<string, unknown>): Promise<R | null> {
  const creds = await credentials();
  if (!creds) throw new ProviderNotConfiguredError();
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${creds.login}:${creds.password}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([task]),
      signal: AbortSignal.timeout(60_000),
      cache: "no-store",
    });
  } catch (err) {
    const timeout = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new ProviderError(timeout ? "DataForSEO did not answer within 60 seconds. Try again." : "Couldn't reach DataForSEO. Check the server's internet connection.");
  }
  let json: DfsResponse<R> | null = null;
  try {
    json = (await res.json()) as DfsResponse<R>;
  } catch {
    json = null;
  }
  if (res.status === 401 || json?.status_code === 40100) {
    throw new ProviderError("DataForSEO rejected the login. Check the API login and password in Settings.");
  }
  if (res.status === 402 || json?.status_code === 40200 || json?.status_code === 40210) {
    throw new ProviderError("Your DataForSEO account has no balance left. Top it up to keep researching.");
  }
  if (!res.ok || !json) throw new ProviderError(`DataForSEO returned an error (${res.status}).`);
  if (json.status_code && json.status_code !== 20000) throw new ProviderError(`DataForSEO: ${json.status_message ?? "request failed"}.`);
  const t = json.tasks?.[0];
  if (!t) throw new ProviderError("DataForSEO returned no task.");
  // 40102 = "No Search Results": a valid, empty answer.
  if (t.status_code === 40102) return null;
  if (t.status_code && t.status_code !== 20000) throw new ProviderError(`DataForSEO: ${t.status_message ?? "task failed"}.`);
  return t.result?.[0] ?? null;
}

/* -------------------------------- parsing -------------------------------- */

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Labs keyword item → metrics. */
function toMetrics(item: DfsKeywordItem): KeywordMetrics | null {
  const keyword = typeof item.keyword === "string" ? normalizeKeyword(item.keyword) : "";
  if (!keyword) return null;
  const info = item.keyword_info ?? {};
  const monthly = (info.monthly_searches ?? [])
    .filter((m) => typeof m?.year === "number" && typeof m?.month === "number")
    .sort((a, b) => a.year! - b.year! || a.month! - b.month!)
    .slice(-12);
  const kd = num(item.keyword_properties?.keyword_difficulty);
  const cpc = num(info.cpc);
  const competition = num(info.competition);
  return {
    keyword,
    volume: num(info.search_volume),
    kd: kd === null ? null : Math.round(kd),
    cpc: cpc === null ? null : Math.round(cpc * 100) / 100,
    competition: competition === null ? null : Math.round(competition * 100) / 100,
    intent: toIntent(item.search_intent_info?.main_intent),
    trend: monthly.length ? monthly.map((m) => num(m.search_volume) ?? 0) : null,
    trendMonths: monthly.length ? monthly.map((m) => `${m.year}-${String(m.month).padStart(2, "0")}`) : null,
  };
}

function location(country: CountryCode, language: LanguageCode) {
  return { location_code: countryDef(country).code, language_code: language };
}

/* ------------------------------- endpoints ------------------------------- */

/** Metrics for up to 700 keywords. Missing keywords (no data) are left out. */
export async function keywordOverview(keywords: string[], country: CountryCode, language: LanguageCode): Promise<{ items: KeywordMetrics[]; fetchedAt: Date }> {
  const list = [...new Set(keywords.map(normalizeKeyword).filter(Boolean))].slice(0, 700);
  if (!list.length) return { items: [], fetchedAt: new Date() };
  const params = { keywords: list, ...location(country, language) };
  const { data, fetchedAt } = await cached("overview", params, CACHE_TTL_MS, async () => {
    const result = await post<DfsLabsResult>("/dataforseo_labs/google/keyword_overview/live", params);
    return (result?.items ?? []).map(toMetrics).filter((m): m is KeywordMetrics => m !== null);
  });
  return { items: data, fetchedAt };
}

const QUESTION = /^(how|what|why|when|where|which|who|whom|whose|can|could|does|do|did|is|are|was|were|should|will|would)\s/;

/** Keyword ideas for a seed: broad (ideas), phrase (suggestions) or questions (suggestions filtered). */
export async function keywordIdeas(
  seed: string,
  country: CountryCode,
  language: LanguageCode,
  match: MatchMode,
  { limit = 100, offset = 0 }: { limit?: number; offset?: number } = {},
): Promise<{ items: KeywordMetrics[]; total: number; fetchedAt: Date }> {
  const keyword = normalizeKeyword(seed);
  const loc = location(country, language);
  if (match === "broad") {
    const params = { keyword, keywords: [keyword], ...loc, limit, offset };
    const { data, fetchedAt } = await cached("ideas", params, CACHE_TTL_MS, async () => {
      const result = await post<DfsLabsResult>("/dataforseo_labs/google/keyword_ideas/live", { keywords: [keyword], ...loc, limit, offset });
      return {
        total: num(result?.total_count) ?? 0,
        items: (result?.items ?? []).map(toMetrics).filter((m): m is KeywordMetrics => m !== null),
      };
    });
    return { ...data, fetchedAt };
  }
  const questions = match === "questions";
  const params = { keyword, ...loc, limit: questions ? Math.max(limit, 300) : limit, offset, questions };
  const { data, fetchedAt } = await cached("suggestions", params, CACHE_TTL_MS, async () => {
    const body: Record<string, unknown> = { keyword, ...loc, limit: params.limit, offset, include_seed_keyword: false };
    let result: DfsLabsResult | null;
    if (questions) {
      // Ask the API to filter; if it refuses the filter, filter locally instead.
      try {
        result = await post<DfsLabsResult>("/dataforseo_labs/google/keyword_suggestions/live", {
          ...body,
          filters: [["keyword", "regex", QUESTION.source]],
        });
      } catch (err) {
        if (!(err instanceof ProviderError) || /login|balance/i.test(err.message)) throw err;
        result = await post<DfsLabsResult>("/dataforseo_labs/google/keyword_suggestions/live", body);
      }
    } else {
      result = await post<DfsLabsResult>("/dataforseo_labs/google/keyword_suggestions/live", body);
    }
    let items = (result?.items ?? []).map(toMetrics).filter((m): m is KeywordMetrics => m !== null);
    let total = num(result?.total_count) ?? items.length;
    if (questions) {
      const before = items.length;
      items = items.filter((m) => QUESTION.test(m.keyword));
      if (items.length !== before) total = items.length;
    }
    return { total, items };
  });
  return { ...data, fetchedAt };
}

function stripWww(host: string): string {
  return host.toLowerCase().replace(/^www\./, "");
}

/** True when a SERP domain belongs to the site domain (same host or a subdomain of it). */
export function isOwnDomain(domain: string, siteDomain: string): boolean {
  const d = stripWww(domain);
  const s = stripWww(siteDomain.replace(/^https?:\/\//, "").replace(/\/.*$/, ""));
  return !!s && (d === s || d.endsWith(`.${s}`));
}

/** Live organic results (top `depth`, max 100). */
export async function serpTop(
  keyword: string,
  country: CountryCode,
  language: LanguageCode,
  depth = 10,
  { ttlMs = CACHE_TTL_MS }: { ttlMs?: number } = {},
): Promise<{ items: SerpRow[]; fetchedAt: Date }> {
  const kw = normalizeKeyword(keyword);
  const d = Math.max(10, Math.min(100, depth));
  const params = { keyword: kw, ...location(country, language), depth: d };
  const { data, fetchedAt } = await cached("serp", params, ttlMs, async () => {
    const result = await post<DfsSerpResult>("/serp/google/organic/live/regular", params);
    const rows: SerpRow[] = [];
    for (const item of result?.items ?? []) {
      if (item?.type !== "organic") continue;
      const rank = num(item.rank_group);
      if (rank === null || typeof item.url !== "string") continue;
      let domain = typeof item.domain === "string" ? item.domain : "";
      if (!domain) {
        try {
          domain = new URL(item.url).host;
        } catch {
          continue;
        }
      }
      rows.push({ rank, domain: stripWww(domain), title: String(item.title ?? ""), url: item.url });
    }
    return rows.sort((a, b) => a.rank - b.rank).slice(0, d);
  });
  return { items: data, fetchedAt };
}
