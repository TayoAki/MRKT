import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { jobs, keywords, settings } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { enqueue } from "@/server/jobs/queue";
import { getSettings } from "@/server/settings";
import { zonedParts, zonedTime } from "@/lib/datetime";
import { COUNTRIES, LANGUAGES, type CountryCode, type LanguageCode } from "@/components/app-pages/seo/constants";
import { isOwnDomain, providerConfigured, serpTop } from "./provider";

/**
 * Rank tracking: once a day (job `seo.check_ranks`, dedupe key below) the live SERP for each
 * tracked keyword is searched for the workspace's site domain. Needs a keyword data provider;
 * without one nothing is scheduled and the job is a no-op.
 */

export const RANK_JOB_KEY = "seo:check_ranks:daily";
const LOCATION_KEY = "seoRankLocation";
/** Rank checks look through the top 100 organic results. */
const RANK_DEPTH = 100;

export type RankLocation = { country: CountryCode; language: LanguageCode };

export async function getRankLocation(): Promise<RankLocation> {
  const db = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, LOCATION_KEY)).limit(1);
  const v = (row?.value ?? {}) as Partial<RankLocation>;
  const country = COUNTRIES.some((c) => c.value === v.country) ? (v.country as CountryCode) : "us";
  const language = LANGUAGES.some((l) => l.value === v.language) ? (v.language as LanguageCode) : "en";
  return { country, language };
}

export async function setRankLocation(loc: RankLocation): Promise<void> {
  const db = await getDb();
  await db
    .insert(settings)
    .values({ key: LOCATION_KEY, value: loc })
    .onConflictDoUpdate({ target: settings.key, set: { value: loc, updatedAt: new Date() } });
}

/** Next 05:20 in the workspace time zone. */
async function nextRunAt(): Promise<Date> {
  const tz = (await getSettings()).timezone || "UTC";
  const now = new Date();
  const p = zonedParts(now, tz);
  let at = zonedTime(p.year, p.month, p.day, 5, 20, tz);
  if (at.getTime() <= now.getTime() + 60_000) {
    const tomorrow = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
    at = zonedTime(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate(), 5, 20, tz);
  }
  return at;
}

/** Makes sure a daily rank check is queued while keywords are tracked and a provider is configured. */
export async function ensureRankSchedule(): Promise<void> {
  const db = await getDb();
  const [pending] = await db
    .select({ id: jobs.id })
    .from(jobs)
    .where(and(eq(jobs.dedupeKey, RANK_JOB_KEY), eq(jobs.status, "pending")))
    .limit(1);
  const [tracked] = await db.select({ id: keywords.id }).from(keywords).where(eq(keywords.tracked, true)).limit(1);
  const configured = await providerConfigured();
  if (!tracked || !configured) {
    if (pending) await db.delete(jobs).where(eq(jobs.id, pending.id));
    return;
  }
  if (!pending) await enqueue("seo.check_ranks", { scheduled: true }, { runAt: await nextRunAt(), dedupeKey: RANK_JOB_KEY });
}

export type RankCheckResult = { skipped: "no-provider" | "no-keywords" } | { checked: number; ranking: number; failed: number };

/** Looks up the site's position for every tracked keyword and stores it. */
export async function checkRanks(): Promise<RankCheckResult> {
  if (!(await providerConfigured())) return { skipped: "no-provider" };
  const db = await getDb();
  const tracked = await db.select().from(keywords).where(eq(keywords.tracked, true));
  if (!tracked.length) return { skipped: "no-keywords" };
  const { siteDomain } = await getSettings();
  const loc = await getRankLocation();

  let ranking = 0;
  let failed = 0;
  let firstError: unknown = null;
  for (const k of tracked) {
    try {
      // Rankings move daily: reuse a SERP for at most 12 hours.
      const { items } = await serpTop(k.keyword, loc.country, loc.language, RANK_DEPTH, { ttlMs: 12 * 3_600_000 });
      const hit = items.find((i) => isOwnDomain(i.domain, siteDomain));
      if (hit) ranking += 1;
      await db
        .update(keywords)
        .set({
          previousPosition: k.lastCheckedAt ? k.position : null,
          position: hit?.rank ?? null,
          rankingUrl: hit?.url ?? null,
          lastCheckedAt: new Date(),
        })
        .where(eq(keywords.id, k.id));
    } catch (err) {
      failed += 1;
      firstError ??= err;
      // A login or balance problem fails every keyword the same way: stop early.
      if (err instanceof Error && /login|balance/i.test(err.message)) break;
    }
  }
  const checked = tracked.length - failed;
  if (checked === 0 && firstError) throw firstError;
  await logActivity({
    module: "seo",
    text: `Checked rankings for **${checked}** tracked ${checked === 1 ? "keyword" : "keywords"} · ${ranking} in the top ${RANK_DEPTH}`,
  });
  return { checked, ranking, failed };
}
