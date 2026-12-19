/**
 * SEO module constants and data shapes shared by the server (src/server/seo) and the
 * client screens. Plain data only: no React, no server imports.
 */

/* ------------------------------------------------------------------ */
/* Keywords                                                            */
/* ------------------------------------------------------------------ */

export type Intent = "informational" | "commercial" | "transactional" | "navigational" | "unknown";

export const INTENT_ORDER: Intent[] = ["informational", "commercial", "transactional", "navigational"];

export const INTENT_COLOR: Record<Intent, string> = {
  informational: "#0e8aa4",
  commercial: "#c27a10",
  transactional: "#2e9a5e",
  navigational: "#7a5bd6",
  unknown: "#9aa2ac",
};

export const INTENT_LABEL: Record<Intent, string> = {
  informational: "Informational",
  commercial: "Commercial",
  transactional: "Transactional",
  navigational: "Navigational",
  unknown: "Unknown",
};

export function toIntent(v: unknown): Intent {
  return typeof v === "string" && (INTENT_ORDER as string[]).includes(v) ? (v as Intent) : "unknown";
}

export type KdBand = { label: "Easy" | "Medium" | "Hard" | "Very hard"; fill: string; text: string };

/** OpenSEO difficulty bands: Easy <30, Medium <50, Hard <70, Very hard. */
export function kdBand(kd: number): KdBand {
  if (kd < 30) return { label: "Easy", fill: "#2e9a5e", text: "#23794a" };
  if (kd < 50) return { label: "Medium", fill: "#c99510", text: "#8f6a06" };
  if (kd < 70) return { label: "Hard", fill: "#dd6e1f", text: "#ae5216" };
  return { label: "Very hard", fill: "#d03a30", text: "#b42f26" };
}

/** Paid competition 0–1 → band word. */
export function competitionBand(c: number): "Low" | "Medium" | "High" {
  if (c < 0.35) return "Low";
  if (c < 0.7) return "Medium";
  return "High";
}

/** Locations offered in the search bar, with DataForSEO location codes. */
export const COUNTRIES = [
  { value: "us", flag: "🇺🇸", label: "United States", code: 2840, language: "en" },
  { value: "gb", flag: "🇬🇧", label: "United Kingdom", code: 2826, language: "en" },
  { value: "ca", flag: "🇨🇦", label: "Canada", code: 2124, language: "en" },
  { value: "au", flag: "🇦🇺", label: "Australia", code: 2036, language: "en" },
  { value: "in", flag: "🇮🇳", label: "India", code: 2356, language: "en" },
  { value: "de", flag: "🇩🇪", label: "Germany", code: 2276, language: "de" },
  { value: "fr", flag: "🇫🇷", label: "France", code: 2250, language: "fr" },
  { value: "es", flag: "🇪🇸", label: "Spain", code: 2724, language: "es" },
  { value: "nl", flag: "🇳🇱", label: "Netherlands", code: 2528, language: "nl" },
] as const;
export type CountryCode = (typeof COUNTRIES)[number]["value"];

export const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "de", label: "German" },
  { value: "fr", label: "French" },
  { value: "es", label: "Spanish" },
  { value: "nl", label: "Dutch" },
] as const;
export type LanguageCode = (typeof LANGUAGES)[number]["value"];

export const MATCH_OPTIONS = [
  { value: "broad", label: "Broad match", hint: "All ideas" },
  { value: "phrase", label: "Phrase match", hint: "Contains the phrase" },
  { value: "questions", label: "Questions only", hint: "how, what, why" },
] as const;
export type MatchMode = (typeof MATCH_OPTIONS)[number]["value"];

export function countryDef(value: string) {
  return COUNTRIES.find((c) => c.value === value) ?? COUNTRIES[0];
}
export function languageDef(value: string) {
  return LANGUAGES.find((l) => l.value === value) ?? LANGUAGES[0];
}

/** Lower-case, single-spaced keyword (how keywords are stored and compared). */
export function normalizeKeyword(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Keyword metrics as a data provider reports them. Any number can be missing. */
export type KeywordMetrics = {
  keyword: string;
  volume: number | null;
  kd: number | null;
  cpc: number | null;
  competition: number | null;
  intent: Intent;
  /** Monthly searches, oldest → newest (up to 12). */
  trend: number[] | null;
  /** "YYYY-MM" for each trend value, when the provider reported them. */
  trendMonths: string[] | null;
};

/** One row in the keyword grids: provider metrics merged with the saved/tracked state. */
export type KwRow = KeywordMetrics & {
  /** Stable row id: the database id when saved, otherwise "idea:<keyword>". */
  id: string;
  dbId: string | null;
  saved: boolean;
  tracked: boolean;
  position: number | null;
  previousPosition: number | null;
  rankingUrl: string | null;
  lastCheckedAt: Date | null;
  createdAt: Date | null;
  source: string | null;
};

export type SerpRow = { rank: number; domain: string; title: string; url: string; own?: boolean };

export type ResearchView = {
  keyword: string;
  country: CountryCode;
  language: LanguageCode;
  match: MatchMode;
  /** The searched keyword's own metrics (null when the provider has no data for it). */
  overview: KeywordMetrics | null;
  ideas: KeywordMetrics[];
  /** Total ideas the provider reports (more can be loaded). */
  ideasTotal: number;
  serp: SerpRow[];
  serpDepth: number;
  /** When the provider data was fetched (cached responses keep their original time). */
  fetchedAt: Date;
};

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-03" → "Mar". */
export function monthShort(ym: string): string {
  const m = Number(ym.slice(5, 7));
  return MONTH_SHORT[m - 1] ?? ym;
}

/** "2026-03" → "Mar 2026". */
export function monthLong(ym: string): string {
  return `${monthShort(ym)} ${ym.slice(0, 4)}`;
}

/**
 * Month keys for a stored trend without months: the `n` months that end with the month
 * before `ref` (providers report complete months only).
 */
export function monthsEndingBefore(ref: Date, n: number): string[] {
  const out: string[] = [];
  let y = ref.getUTCFullYear();
  let m = ref.getUTCMonth(); // 0-based → previous month in 1-based terms
  if (m === 0) {
    y -= 1;
    m = 12;
  }
  for (let i = 0; i < n; i++) {
    out.unshift(`${y}-${String(m).padStart(2, "0")}`);
    m -= 1;
    if (m === 0) {
      y -= 1;
      m = 12;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Site audit                                                          */
/* ------------------------------------------------------------------ */

export type Severity = "critical" | "warning" | "notice";

export const SEVERITY_ORDER: Severity[] = ["critical", "warning", "notice"];

export const SEVERITY: Record<Severity, { label: string; section: string; plural: string; color: string }> = {
  critical: { label: "Critical", section: "Critical", plural: "critical", color: "#c0362c" },
  warning: { label: "Warning", section: "Warnings", plural: "warnings", color: "#a65706" },
  notice: { label: "Notice", section: "Notices", plural: "notices", color: "#1a5fd8" },
};

export const AUDIT_PAGE_LIMITS = [10, 25, 50, 100, 200] as const;
export const DEFAULT_AUDIT_PAGES = 50;

export type AuditStatus = "queued" | "running" | "done" | "failed";

export type AuditSummary = {
  id: string;
  url: string;
  domain: string;
  status: AuditStatus;
  maxPages: number;
  pagesCrawled: number;
  avgResponseMs: number | null;
  error: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  createdAt: Date;
};

export type AuditIssueGroup = {
  type: string;
  severity: Severity;
  title: string;
  explanation: string;
  howToFix: string;
  pages: { url: string; path: string; detail: string }[];
};

export type AuditPageRow = {
  id: string;
  url: string;
  path: string;
  status: number | null;
  title: string | null;
  metaDescription: string | null;
  h1Count: number | null;
  words: number | null;
  images: number | null;
  imagesMissingAlt: number | null;
  speedMs: number | null;
};

export type AuditHistoryItem = {
  id: string;
  url: string;
  status: AuditStatus;
  pagesCrawled: number;
  issues: number;
  createdAt: Date;
  finishedAt: Date | null;
};

/** Path + query of a URL for display ("/" for the root). */
export function urlPath(url: string): string {
  try {
    const u = new URL(url);
    return `${u.pathname || "/"}${u.search}`;
  } catch {
    return url;
  }
}

/** Host without "www." for display. */
export function urlDomain(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Health score 0–100 from the issues: each affected page costs 1 when its worst issue is
 * critical, 0.5 for a warning and 0.1 for a notice, relative to the pages crawled.
 */
export function healthScore(issues: { severity: Severity; pageUrl: string }[], pagesCrawled: number): number {
  const worst = new Map<string, number>();
  const cost: Record<Severity, number> = { critical: 1, warning: 0.5, notice: 0.1 };
  for (const i of issues) worst.set(i.pageUrl, Math.max(worst.get(i.pageUrl) ?? 0, cost[i.severity]));
  const pages = Math.max(pagesCrawled, worst.size, 1);
  let penalty = 0;
  for (const v of worst.values()) penalty += v;
  return Math.max(0, Math.min(100, Math.round(100 * (1 - penalty / pages))));
}
