import { hashString, mulberry32 } from "./random";

/**
 * SEO keyword research mock data (SITE_SPEC 8, 7.10). Deterministic: hard-coded rows plus
 * trends and SERPs derived from a seeded PRNG at module scope. Generic terms and domains only.
 */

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

export type KeywordRow = {
  id: string;
  keyword: string;
  volume: number;
  kd: number;
  cpc: number;
  competition: number;
  intent: Intent;
  /** 12 monthly volumes, Jan → Dec 2026. */
  trend: number[];
};

export const SEED_KEYWORD = "open source crm";
/** The idea list reports the full provider count; 20 rows are loaded. */
export const KEYWORD_IDEAS_TOTAL = 143;
export const TREND_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const TREND_RANGE = "Jan – Dec 2026";

/** Search volumes come in buckets, like the data providers report them. */
const BUCKETS = [
  10, 20, 30, 40, 50, 70, 90, 110, 140, 170, 210, 260, 320, 390, 480, 590, 720, 880, 1000, 1300, 1600, 1900, 2400, 2900,
  3600, 4400, 5400, 6600, 8100, 9900, 12100, 14800, 18100, 22200, 27100, 33100, 40500, 49500, 60500, 74000, 90500, 110000,
  135000, 165000, 201000, 246000, 301000,
];

function bucket(n: number): number {
  let best = BUCKETS[0];
  for (const b of BUCKETS) if (Math.abs(b - n) < Math.abs(best - n)) best = b;
  return best;
}

/** B2B software seasonality: dips in summer and late December, peaks in Q1 and autumn. */
const SEASON = [1, 1, 1.22, 1, 0.82, 0.82, 0.67, 0.82, 1, 1.22, 1.22, 1];

function makeTrend(keyword: string, volume: number): number[] {
  const rand = mulberry32(hashString(keyword));
  return SEASON.map((s) => bucket(volume * s * (0.9 + rand() * 0.2)));
}

type Seed = Omit<KeywordRow, "id" | "trend">;

const SEEDS: Seed[] = [
  { keyword: "open source crm", volume: 14800, kd: 41, cpc: 18.2, competition: 0.34, intent: "commercial" },
  { keyword: "what is a crm", volume: 49500, kd: 58, cpc: 6.3, competition: 0.03, intent: "informational" },
  { keyword: "free crm software", volume: 33100, kd: 62, cpc: 21.4, competition: 0.48, intent: "commercial" },
  { keyword: "best crm for small business", volume: 22200, kd: 69, cpc: 41.2, competition: 0.58, intent: "commercial" },
  { keyword: "marketing automation software", volume: 18100, kd: 71, cpc: 32.5, competition: 0.61, intent: "commercial" },
  { keyword: "crm login", volume: 12100, kd: 18, cpc: 2.1, competition: 0.02, intent: "navigational" },
  { keyword: "contact management software", volume: 9900, kd: 57, cpc: 14.6, competition: 0.47, intent: "commercial" },
  { keyword: "newsletter platform", volume: 8100, kd: 55, cpc: 11.9, competition: 0.44, intent: "commercial" },
  { keyword: "crm for startups", volume: 6600, kd: 47, cpc: 24.65, competition: 0.52, intent: "commercial" },
  { keyword: "sales pipeline template", volume: 5400, kd: 26, cpc: 3.2, competition: 0.09, intent: "informational" },
  { keyword: "crm comparison", volume: 3600, kd: 52, cpc: 19.7, competition: 0.39, intent: "commercial" },
  { keyword: "self hosted crm", volume: 2900, kd: 28, cpc: 9.1, competition: 0.21, intent: "commercial" },
  { keyword: "crm with email marketing", volume: 2900, kd: 44, cpc: 20.4, competition: 0.41, intent: "commercial" },
  { keyword: "crm pricing", volume: 2400, kd: 39, cpc: 16.3, competition: 0.29, intent: "transactional" },
  { keyword: "email marketing open source", volume: 1900, kd: 33, cpc: 7.8, competition: 0.18, intent: "commercial" },
  { keyword: "how to choose a crm", volume: 1600, kd: 22, cpc: 4.8, competition: 0.06, intent: "informational" },
  { keyword: "open source marketing tools", volume: 1300, kd: 24, cpc: 5.4, competition: 0.12, intent: "informational" },
  { keyword: "crm free trial", volume: 1000, kd: 31, cpc: 22.1, competition: 0.55, intent: "transactional" },
  { keyword: "self hosted email marketing", volume: 880, kd: 19, cpc: 6.9, competition: 0.15, intent: "commercial" },
  { keyword: "crm data migration", volume: 590, kd: 15, cpc: 12.4, competition: 0.08, intent: "informational" },
];

/** The searched keyword's own trend, hand-set so the chart labels read cleanly. */
const SEED_TREND = [14800, 14800, 18100, 14800, 12100, 12100, 9900, 12100, 14800, 18100, 18100, 14800];

function slug(s: string): string {
  return s.replace(/[^a-z0-9]+/g, "-");
}

export const KEYWORDS: KeywordRow[] = SEEDS.map((s) => ({
  ...s,
  id: slug(s.keyword),
  trend: s.keyword === SEED_KEYWORD ? SEED_TREND : makeTrend(s.keyword, s.volume),
}));

/** A keyword row for any query: the loaded row if we have it, otherwise a stable synthetic one. */
export function researchKeyword(query: string): KeywordRow {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  const hit = KEYWORDS.find((k) => k.keyword === q);
  if (hit) return hit;
  const rand = mulberry32(hashString(`kw:${q}`));
  const volume = bucket(200 + rand() * rand() * 40000);
  const intents: Intent[] = ["informational", "commercial", "commercial", "transactional", "navigational"];
  const row = {
    id: slug(q),
    keyword: q,
    volume,
    kd: Math.round(8 + rand() * 80),
    cpc: Math.round((0.6 + rand() * 30) * 100) / 100,
    competition: Math.round(rand() * 100) / 100,
    intent: intents[Math.floor(rand() * intents.length)],
  };
  return { ...row, trend: makeTrend(q, volume) };
}

export type SerpRow = { rank: number; domain: string; title: string; own?: boolean };

export const OWN_DOMAIN = "northwind.studio";

const SEED_SERP: SerpRow[] = [
  { rank: 1, domain: "crmguide.com", title: "Open source CRM: 9 options compared for 2026" },
  { rank: 2, domain: "startupstack.io", title: "The startup CRM stack we actually run" },
  { rank: 3, domain: "softwarereviews.net", title: "Best open source CRM software · Reviews" },
  { rank: 4, domain: "opencompare.org", title: "Open source CRM comparison table" },
  { rank: 5, domain: "selfhosted.wiki", title: "CRM · Self-hosted software list" },
  { rank: 6, domain: "smallbizhq.com", title: "How to pick a CRM when you're under 50 people" },
  { rank: 7, domain: "devforum.dev", title: "Ask: which open source CRM do you self-host?" },
  { rank: 8, domain: "marketingstack.co", title: "Open source marketing tools, ranked" },
  { rank: 9, domain: OWN_DOMAIN, title: "How we replaced six tools with one", own: true },
  { rank: 10, domain: "saasnotes.blog", title: "Why we moved our customer data to open source" },
];

const DOMAIN_POOL = [
  "crmguide.com",
  "startupstack.io",
  "softwarereviews.net",
  "opencompare.org",
  "selfhosted.wiki",
  "smallbizhq.com",
  "devforum.dev",
  "marketingstack.co",
  "saasnotes.blog",
  "growthplaybook.org",
  "toolfinder.app",
  "learnmarketing.edu",
];

const TITLE_TEMPLATES = [
  (k: string) => `${cap(k)}: a practical guide`,
  (k: string) => `The 12 best ${k} options in 2026`,
  (k: string) => `${cap(k)}, explained in five minutes`,
  (k: string) => `What we learned about ${k} this year`,
  (k: string) => `${cap(k)} · Compare features and pricing`,
  (k: string) => `Ask: recommendations for ${k}?`,
  (k: string) => `A checklist for ${k}`,
  (k: string) => `${cap(k)}: pros, cons and alternatives`,
  (k: string) => `Beginner's guide to ${k}`,
  (k: string) => `${cap(k)} for small teams`,
];

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Top 10 organic results for a keyword (seeded shuffle for anything but the seed). */
export function serpFor(keyword: string): SerpRow[] {
  if (keyword === SEED_KEYWORD) return SEED_SERP;
  const rand = mulberry32(hashString(`serp:${keyword}`));
  const domains = [...DOMAIN_POOL];
  for (let i = domains.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [domains[i], domains[j]] = [domains[j], domains[i]];
  }
  const titles = [...TITLE_TEMPLATES];
  for (let i = titles.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [titles[i], titles[j]] = [titles[j], titles[i]];
  }
  return domains.slice(0, 10).map((domain, i) => ({ rank: i + 1, domain, title: titles[i](keyword) }));
}

export const RECENT_SEARCHES = ["self hosted crm", "newsletter platform", "marketing automation software", "crm for startups"];

export const COUNTRIES = [
  { value: "us", flag: "🇺🇸", label: "United States" },
  { value: "gb", flag: "🇬🇧", label: "United Kingdom" },
  { value: "de", flag: "🇩🇪", label: "Germany" },
  { value: "ca", flag: "🇨🇦", label: "Canada" },
] as const;

export const LANGUAGES = ["English", "German", "French", "Spanish"] as const;
