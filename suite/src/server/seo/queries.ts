import "server-only";
import { and, asc, count, desc, eq, inArray, or } from "drizzle-orm";
import { getDb } from "@/db";
import { auditIssues, auditPages, audits, jobs, keywords } from "@/db/schema";
import { getSettings } from "@/server/settings";
import {
  COUNTRIES,
  LANGUAGES,
  MATCH_OPTIONS,
  monthsEndingBefore,
  normalizeKeyword,
  SEVERITY_ORDER,
  toIntent,
  urlDomain,
  urlPath,
  type AuditHistoryItem,
  type AuditIssueGroup,
  type AuditPageRow,
  type AuditSummary,
  type CountryCode,
  type KwRow,
  type LanguageCode,
  type MatchMode,
  type ResearchView,
  type Severity,
} from "@/components/app-pages/seo/constants";
import { failStaleAudits } from "./audit";
import { issueDef } from "./issues";
import { isOwnDomain, keywordIdeas, keywordOverview, ProviderError, ProviderNotConfiguredError, providerConfigured, recentSearches, serpTop } from "./provider";
import { ensureRankSchedule, getRankLocation, type RankLocation } from "./ranks";

/* ------------------------------- keywords -------------------------------- */

type KeywordRecord = typeof keywords.$inferSelect;

export function toKwRow(k: KeywordRecord): KwRow {
  const trend = Array.isArray(k.trend) && k.trend.length ? k.trend.map((n) => Number(n) || 0) : null;
  return {
    id: k.id,
    dbId: k.id,
    keyword: k.keyword,
    volume: k.volume,
    kd: k.kd,
    cpc: k.cpc,
    competition: k.competition,
    intent: toIntent(k.intent),
    trend,
    trendMonths: trend ? monthsEndingBefore(k.createdAt, trend.length) : null,
    saved: k.saved,
    tracked: k.tracked,
    position: k.position,
    previousPosition: k.previousPosition,
    rankingUrl: k.rankingUrl,
    lastCheckedAt: k.lastCheckedAt,
    createdAt: k.createdAt,
    source: k.source,
  };
}

export type ResearchQuery = { q: string; country: CountryCode; language: LanguageCode; match: MatchMode; depth: number };

/** Reads and validates the research search params (`q`, `loc`, `lang`, `match`, `serp`). */
export function parseResearchQuery(sp: Record<string, string | string[] | undefined>, fallback: RankLocation): ResearchQuery {
  const one = (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v : Array.isArray(v) ? (v[0] ?? "") : "";
  };
  const q = normalizeKeyword(one("q")).slice(0, 80);
  const country = (COUNTRIES.find((c) => c.value === one("loc"))?.value ?? fallback.country) as CountryCode;
  const language = (LANGUAGES.find((l) => l.value === one("lang"))?.value ?? (one("loc") ? COUNTRIES.find((c) => c.value === country)!.language : fallback.language)) as LanguageCode;
  const match = (MATCH_OPTIONS.find((m) => m.value === one("match"))?.value ?? "broad") as MatchMode;
  const depth = one("serp") === "100" ? 100 : 10;
  return { q, country, language, match, depth };
}

export type KeywordsPageData = {
  providerConfigured: boolean;
  siteDomain: string;
  saved: KwRow[];
  recent: string[];
  query: ResearchQuery;
  research: ResearchView | null;
  researchError: string | null;
  rankLocation: RankLocation;
  rankCheck: { running: boolean; lastCheckedAt: Date | null; nextAt: Date | null };
};

export async function getKeywordsPage(sp: Record<string, string | string[] | undefined>): Promise<KeywordsPageData> {
  const db = await getDb();
  const [configured, settings, rankLocation, rows] = await Promise.all([
    providerConfigured(),
    getSettings(),
    getRankLocation(),
    db.select().from(keywords).orderBy(desc(keywords.createdAt), asc(keywords.keyword)),
  ]);
  const query = parseResearchQuery(sp, rankLocation);
  const saved = rows.map(toKwRow);

  let research: ResearchView | null = null;
  let researchError: string | null = null;
  if (query.q && configured) {
    try {
      const [overview, ideas, serp] = await Promise.all([
        keywordOverview([query.q], query.country, query.language),
        keywordIdeas(query.q, query.country, query.language, query.match),
        serpTop(query.q, query.country, query.language, query.depth),
      ]);
      research = {
        keyword: query.q,
        country: query.country,
        language: query.language,
        match: query.match,
        overview: overview.items.find((m) => m.keyword === query.q) ?? overview.items[0] ?? null,
        ideas: ideas.items,
        ideasTotal: Math.max(ideas.total, ideas.items.length),
        serp: serp.items.map((s) => ({ ...s, own: isOwnDomain(s.domain, settings.siteDomain) })),
        serpDepth: query.depth,
        fetchedAt: new Date(Math.min(overview.fetchedAt.getTime(), ideas.fetchedAt.getTime(), serp.fetchedAt.getTime())),
      };
    } catch (err) {
      researchError =
        err instanceof ProviderError || err instanceof ProviderNotConfiguredError ? err.message : "Keyword research failed. Try again in a moment.";
      if (!(err instanceof ProviderError)) console.error("[seo] research failed", err);
    }
  }

  const recent = configured ? await recentSearches() : [];
  if (configured) await ensureRankSchedule().catch(() => {});

  const tracked = saved.filter((k) => k.tracked);
  const lastCheckedAt = tracked.reduce<Date | null>((max, k) => (k.lastCheckedAt && (!max || k.lastCheckedAt > max) ? k.lastCheckedAt : max), null);
  const rankJobs = await db
    .select({ status: jobs.status, runAt: jobs.runAt })
    .from(jobs)
    .where(and(eq(jobs.type, "seo.check_ranks"), or(eq(jobs.status, "pending"), eq(jobs.status, "running"))));
  const now = Date.now();
  const running = rankJobs.some((j) => j.status === "running" || j.runAt.getTime() <= now);
  const upcoming = rankJobs.filter((j) => j.status === "pending" && j.runAt.getTime() > now).sort((a, b) => a.runAt.getTime() - b.runAt.getTime())[0];

  return {
    providerConfigured: configured,
    siteDomain: settings.siteDomain,
    saved,
    recent,
    query,
    research,
    researchError,
    rankLocation,
    rankCheck: { running, lastCheckedAt, nextAt: upcoming?.runAt ?? null },
  };
}

/* --------------------------------- audit --------------------------------- */

export type AuditPageData = {
  defaultUrl: string;
  audit: AuditSummary | null;
  issues: AuditIssueGroup[];
  pages: AuditPageRow[];
  history: AuditHistoryItem[];
};

function toSummary(a: typeof audits.$inferSelect): AuditSummary {
  return {
    id: a.id,
    url: a.url,
    domain: urlDomain(a.url),
    status: a.status,
    maxPages: a.maxPages,
    pagesCrawled: a.pagesCrawled,
    avgResponseMs: a.avgResponseMs,
    error: a.error,
    startedAt: a.startedAt,
    finishedAt: a.finishedAt,
    createdAt: a.createdAt,
  };
}

export async function getAuditPage(auditId?: string): Promise<AuditPageData> {
  await failStaleAudits();
  const db = await getDb();
  const { siteDomain } = await getSettings();
  const defaultUrl = siteDomain ? `https://${String(siteDomain).replace(/^https?:\/\//, "").replace(/\/+$/, "")}` : "https://";

  const recent = await db.select().from(audits).orderBy(desc(audits.createdAt)).limit(12);
  const issueCounts = recent.length
    ? await db
        .select({ auditId: auditIssues.auditId, n: count() })
        .from(auditIssues)
        .where(inArray(auditIssues.auditId, recent.map((a) => a.id)))
        .groupBy(auditIssues.auditId)
    : [];
  const countBy = new Map(issueCounts.map((r) => [r.auditId, r.n]));
  const history: AuditHistoryItem[] = recent.map((a) => ({
    id: a.id,
    url: a.url,
    status: a.status,
    pagesCrawled: a.pagesCrawled,
    issues: countBy.get(a.id) ?? 0,
    createdAt: a.createdAt,
    finishedAt: a.finishedAt,
  }));

  let row = auditId ? recent.find((a) => a.id === auditId) : recent[0];
  if (auditId && !row) {
    [row] = await db.select().from(audits).where(eq(audits.id, auditId)).limit(1);
  }
  if (!row) return { defaultUrl, audit: null, issues: [], pages: [], history };

  const [pageRows, issueRows] = await Promise.all([
    db.select().from(auditPages).where(eq(auditPages.auditId, row.id)),
    db.select().from(auditIssues).where(eq(auditIssues.auditId, row.id)),
  ]);

  const groups = new Map<string, AuditIssueGroup>();
  for (const i of issueRows) {
    let g = groups.get(i.type);
    if (!g) {
      const def = issueDef(i.type, i.severity);
      g = { type: i.type, severity: i.severity, title: def.title, explanation: def.explanation, howToFix: def.howToFix, pages: [] };
      groups.set(i.type, g);
    }
    g.pages.push({ url: i.pageUrl, path: urlPath(i.pageUrl), detail: i.detail ?? "" });
  }
  const sevRank = (s: Severity) => SEVERITY_ORDER.indexOf(s);
  const issues = [...groups.values()]
    .map((g) => ({ ...g, pages: g.pages.sort((a, b) => a.path.localeCompare(b.path)) }))
    .sort((a, b) => sevRank(a.severity) - sevRank(b.severity) || b.pages.length - a.pages.length || a.title.localeCompare(b.title));

  const pages: AuditPageRow[] = pageRows.map((p) => ({
    id: p.id,
    url: p.url,
    path: urlPath(p.url),
    status: p.statusCode,
    title: p.title,
    metaDescription: p.metaDescription,
    h1Count: p.h1Count,
    words: p.wordCount,
    images: p.images,
    imagesMissingAlt: p.imagesMissingAlt,
    speedMs: p.responseMs,
  }));

  return { defaultUrl, audit: toSummary(row), issues, pages, history };
}
