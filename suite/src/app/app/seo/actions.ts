"use server";

import { and, eq, inArray, or } from "drizzle-orm";
import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { audits, keywords } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { generateText } from "@/server/ai";
import { requireUser } from "@/server/auth";
import { enqueue, runDueJobs } from "@/server/jobs/queue";
import { getSettings } from "@/server/settings";
import { checkAuditTarget, MAX_AUDIT_PAGES, normalizeAuditUrl } from "@/server/seo/audit";
import { keywordIdeas, keywordOverview, ProviderError, ProviderNotConfiguredError, providerConfigured } from "@/server/seo/provider";
import { ensureRankSchedule, setRankLocation } from "@/server/seo/ranks";
import {
  COUNTRIES,
  DEFAULT_AUDIT_PAGES,
  INTENT_ORDER,
  LANGUAGES,
  MATCH_OPTIONS,
  normalizeKeyword,
  type CountryCode,
  type KeywordMetrics,
  type LanguageCode,
} from "@/components/app-pages/seo/constants";

type Fail = { error: string };

const countrySchema = z.enum(COUNTRIES.map((c) => c.value) as [CountryCode, ...CountryCode[]]);
const languageSchema = z.enum(LANGUAGES.map((l) => l.value) as [LanguageCode, ...LanguageCode[]]);
const keywordText = z
  .string()
  .transform(normalizeKeyword)
  .pipe(z.string().min(1, "Enter a keyword.").max(80, "Keywords can be at most 80 characters."));

const metricsSchema = z.object({
  keyword: keywordText,
  volume: z.number().int().min(0).max(1e10).nullable(),
  kd: z.number().int().min(0).max(100).nullable(),
  cpc: z.number().min(0).max(100_000).nullable(),
  competition: z.number().min(0).max(1).nullable(),
  intent: z.enum([...INTENT_ORDER, "unknown"]),
  trend: z.array(z.number().min(0).max(1e10)).max(24).nullable(),
});
type MetricsInput = z.infer<typeof metricsSchema>;

const idsSchema = z.array(z.string().uuid()).min(1, "Select at least one keyword.").max(1000);

function firstIssue(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Check the form and try again.";
}

function providerMessage(err: unknown): string {
  if (err instanceof ProviderError || err instanceof ProviderNotConfiguredError) return err.message;
  console.error("[seo] provider call failed", err);
  return "The keyword data provider didn't answer. Try again in a moment.";
}

function metricsPatch(m: Partial<MetricsInput> | KeywordMetrics) {
  return {
    volume: m.volume ?? null,
    kd: m.kd ?? null,
    cpc: m.cpc ?? null,
    competition: m.competition ?? null,
    intent: m.intent && m.intent !== "unknown" ? m.intent : null,
    trend: m.trend ?? null,
  };
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/* -------------------------------------------------------------------------- */
/* Keywords                                                                   */
/* -------------------------------------------------------------------------- */

/** Saves keywords from research results (with their metrics) to the saved list. */
export async function saveKeywords(input: { rows: unknown[] }): Promise<{ ok: true; saved: number } | Fail> {
  const user = await requireUser();
  const parsed = z.array(metricsSchema).min(1, "Select at least one keyword.").max(1000).safeParse(input?.rows);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const db = await getDb();
    for (const row of parsed.data) {
      await db
        .insert(keywords)
        .values({ keyword: row.keyword, ...metricsPatch(row), saved: true, source: "research" })
        .onConflictDoUpdate({ target: keywords.keyword, set: { ...metricsPatch(row), saved: true } });
    }
    const n = parsed.data.length;
    await logActivity({
      module: "seo",
      actor: user.name,
      text: n === 1 ? `Saved the keyword **${parsed.data[0].keyword}**` : `Saved **${n}** keywords`,
    });
    refresh();
    return { ok: true, saved: n };
  } catch (err) {
    console.error("[seo] saveKeywords", err);
    return { error: "Couldn't save the keywords. Try again." };
  }
}

/** Removes keywords from the saved list (rows that are not tracked either are deleted). */
export async function unsaveKeywords(input: { ids: unknown }): Promise<{ ok: true; removed: number } | Fail> {
  await requireUser();
  const parsed = idsSchema.safeParse(input?.ids);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const db = await getDb();
    await db.update(keywords).set({ saved: false }).where(inArray(keywords.id, parsed.data));
    await db.delete(keywords).where(and(inArray(keywords.id, parsed.data), eq(keywords.tracked, false)));
    refresh();
    return { ok: true, removed: parsed.data.length };
  } catch (err) {
    console.error("[seo] unsaveKeywords", err);
    return { error: "Couldn't update the keywords. Try again." };
  }
}

/**
 * Turns rank tracking on. Accepts saved ids and/or research rows (which are saved first).
 * The location is remembered for the daily rank check.
 */
export async function trackKeywords(input: {
  ids?: unknown;
  rows?: unknown[];
  country?: unknown;
  language?: unknown;
}): Promise<{ ok: true; tracked: number; checking: boolean } | Fail> {
  const user = await requireUser();
  const ids = input?.ids === undefined ? { success: true as const, data: [] as string[] } : z.array(z.string().uuid()).max(1000).safeParse(input.ids);
  const rows = input?.rows === undefined ? { success: true as const, data: [] as MetricsInput[] } : z.array(metricsSchema).max(1000).safeParse(input.rows);
  if (!ids.success) return { error: firstIssue(ids.error) };
  if (!rows.success) return { error: firstIssue(rows.error) };
  if (!ids.data.length && !rows.data.length) return { error: "Select at least one keyword." };
  const country = countrySchema.safeParse(input?.country);
  const language = languageSchema.safeParse(input?.language);
  try {
    const db = await getDb();
    for (const row of rows.data) {
      await db
        .insert(keywords)
        .values({ keyword: row.keyword, ...metricsPatch(row), saved: true, tracked: true, source: "research" })
        .onConflictDoUpdate({ target: keywords.keyword, set: { ...metricsPatch(row), tracked: true } });
    }
    if (ids.data.length) await db.update(keywords).set({ tracked: true }).where(inArray(keywords.id, ids.data));
    if (country.success && language.success) await setRankLocation({ country: country.data, language: language.data });

    const names = [
      ...rows.data.map((r) => r.keyword),
      ...(ids.data.length ? (await db.select({ k: keywords.keyword }).from(keywords).where(inArray(keywords.id, ids.data))).map((r) => r.k) : []),
    ];
    const n = new Set(names).size;
    await logActivity({
      module: "seo",
      actor: user.name,
      text: n === 1 ? `Started tracking rankings for **${names[0]}**` : `Started tracking rankings for **${n}** keywords`,
    });

    // With a provider: check positions now and keep a daily check queued.
    const configured = await providerConfigured();
    if (configured) {
      await enqueue("seo.check_ranks", {}, { dedupeKey: "seo:check_ranks:now" });
      await ensureRankSchedule();
      after(() => runDueJobs());
    }
    refresh();
    return { ok: true, tracked: n, checking: configured };
  } catch (err) {
    console.error("[seo] trackKeywords", err);
    return { error: "Couldn't turn on tracking. Try again." };
  }
}

/** Turns rank tracking off (rows that are not saved are deleted). */
export async function untrackKeywords(input: { ids: unknown }): Promise<{ ok: true; untracked: number } | Fail> {
  await requireUser();
  const parsed = idsSchema.safeParse(input?.ids);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const db = await getDb();
    await db.update(keywords).set({ tracked: false }).where(inArray(keywords.id, parsed.data));
    await db.delete(keywords).where(and(inArray(keywords.id, parsed.data), eq(keywords.saved, false)));
    await ensureRankSchedule();
    refresh();
    return { ok: true, untracked: parsed.data.length };
  } catch (err) {
    console.error("[seo] untrackKeywords", err);
    return { error: "Couldn't turn off tracking. Try again." };
  }
}

/** Deletes keywords (saved and tracked state, metrics and rank history). */
export async function deleteKeywords(input: { ids: unknown }): Promise<{ ok: true; deleted: number } | Fail> {
  const user = await requireUser();
  const parsed = idsSchema.safeParse(input?.ids);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  try {
    const db = await getDb();
    const removed = await db.delete(keywords).where(inArray(keywords.id, parsed.data)).returning({ keyword: keywords.keyword });
    await ensureRankSchedule();
    if (removed.length) {
      await logActivity({
        module: "seo",
        actor: user.name,
        text: removed.length === 1 ? `Deleted the keyword **${removed[0].keyword}**` : `Deleted **${removed.length}** keywords`,
      });
    }
    refresh();
    return { ok: true, deleted: removed.length };
  } catch (err) {
    console.error("[seo] deleteKeywords", err);
    return { error: "Couldn't delete the keywords. Try again." };
  }
}

/** Splits "a, b\nc" into normalized, unique keywords. */
function splitKeywords(text: string): string[] {
  return [...new Set(text.split(/[,\n;]+/).map(normalizeKeyword).filter(Boolean))];
}

/**
 * Adds keywords typed by hand (comma or newline separated) to the saved list. With a data
 * provider, their metrics are fetched right away.
 */
export async function addKeywords(input: {
  text: unknown;
  track?: unknown;
  country?: unknown;
  language?: unknown;
}): Promise<{ ok: true; added: number; existing: number; enriched: number; note: string | null } | Fail> {
  const user = await requireUser();
  const text = z.string().max(20_000).safeParse(input?.text);
  if (!text.success) return { error: "That list is too long. Add at most 200 keywords at a time." };
  const list = splitKeywords(text.data);
  if (!list.length) return { error: "Enter at least one keyword." };
  if (list.length > 200) return { error: "Add at most 200 keywords at a time." };
  const tooLong = list.find((k) => k.length > 80);
  if (tooLong) return { error: `“${tooLong.slice(0, 40)}…” is longer than 80 characters.` };
  const track = input?.track === true;
  const country = countrySchema.safeParse(input?.country);
  const language = languageSchema.safeParse(input?.language);

  try {
    const db = await getDb();
    const before = await db.select({ id: keywords.id, keyword: keywords.keyword }).from(keywords).where(inArray(keywords.keyword, list));
    const existing = new Set(before.map((r) => r.keyword));
    for (const k of list) {
      await db
        .insert(keywords)
        .values({ keyword: k, saved: true, tracked: track, source: "manual" })
        .onConflictDoUpdate({ target: keywords.keyword, set: track ? { saved: true, tracked: true } : { saved: true } });
    }
    const added = list.filter((k) => !existing.has(k)).length;

    let enriched = 0;
    let note: string | null = null;
    const configured = await providerConfigured();
    if (configured && country.success && language.success) {
      try {
        const { items } = await keywordOverview(list, country.data, language.data);
        for (const m of items) {
          if (!list.includes(m.keyword)) continue;
          await db.update(keywords).set(metricsPatch(m)).where(eq(keywords.keyword, m.keyword));
          enriched += 1;
        }
        if (enriched < list.length) note = `No search data for ${plural(list.length - enriched, "keyword")}.`;
      } catch (err) {
        note = providerMessage(err);
      }
    }
    if (track && country.success && language.success) await setRankLocation({ country: country.data, language: language.data });
    if (track && configured) {
      await enqueue("seo.check_ranks", {}, { dedupeKey: "seo:check_ranks:now" });
      await ensureRankSchedule();
      after(() => runDueJobs());
    }
    await logActivity({
      module: "seo",
      actor: user.name,
      text: list.length === 1 ? `Added the keyword **${list[0]}**` : `Added **${list.length}** keywords`,
    });
    refresh();
    return { ok: true, added, existing: list.length - added, enriched, note };
  } catch (err) {
    console.error("[seo] addKeywords", err);
    return { error: "Couldn't add the keywords. Try again." };
  }
}

/** Fetches fresh metrics for saved keywords from the data provider. */
export async function refreshKeywordData(input: { ids: unknown; country: unknown; language: unknown }): Promise<{ ok: true; updated: number; missing: number } | Fail> {
  await requireUser();
  const ids = idsSchema.safeParse(input?.ids);
  if (!ids.success) return { error: firstIssue(ids.error) };
  const country = countrySchema.safeParse(input?.country);
  const language = languageSchema.safeParse(input?.language);
  if (!country.success || !language.success) return { error: "Pick a location and language first." };
  if (!(await providerConfigured())) return { error: "Connect a keyword data provider in Settings to fetch keyword data." };
  try {
    const db = await getDb();
    const rows = await db.select({ id: keywords.id, keyword: keywords.keyword }).from(keywords).where(inArray(keywords.id, ids.data));
    const { items } = await keywordOverview(
      rows.map((r) => r.keyword),
      country.data,
      language.data,
    );
    let updated = 0;
    for (const m of items) {
      const row = rows.find((r) => r.keyword === m.keyword);
      if (!row) continue;
      await db.update(keywords).set(metricsPatch(m)).where(eq(keywords.id, row.id));
      updated += 1;
    }
    refresh();
    return { ok: true, updated, missing: rows.length - updated };
  } catch (err) {
    return { error: providerMessage(err) };
  }
}

/** Queues a rank check for every tracked keyword now. */
export async function checkRanksNow(): Promise<{ ok: true } | Fail> {
  await requireUser();
  if (!(await providerConfigured())) return { error: "Rank tracking needs a keyword data provider. Connect one in Settings." };
  try {
    const db = await getDb();
    const [any] = await db.select({ id: keywords.id }).from(keywords).where(eq(keywords.tracked, true)).limit(1);
    if (!any) return { error: "Track a keyword first." };
    await enqueue("seo.check_ranks", {}, { dedupeKey: "seo:check_ranks:now" });
    await ensureRankSchedule();
    after(() => runDueJobs());
    refresh();
    return { ok: true };
  } catch (err) {
    console.error("[seo] checkRanksNow", err);
    return { error: "Couldn't start the rank check. Try again." };
  }
}

/** The next page of keyword ideas for a search (used by "Load more"). */
export async function loadMoreIdeas(input: {
  q: unknown;
  country: unknown;
  language: unknown;
  match: unknown;
  offset: unknown;
}): Promise<{ ok: true; items: KeywordMetrics[]; total: number } | Fail> {
  await requireUser();
  const schema = z.object({
    q: keywordText,
    country: countrySchema,
    language: languageSchema,
    match: z.enum(MATCH_OPTIONS.map((m) => m.value) as ["broad", "phrase", "questions"]),
    offset: z.number().int().min(1).max(10_000),
  });
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  if (!(await providerConfigured())) return { error: "Connect a keyword data provider in Settings to research new keywords." };
  try {
    const { q, country, language, match, offset } = parsed.data;
    const res = await keywordIdeas(q, country, language, match, { limit: 100, offset });
    return { ok: true, items: res.items, total: res.total };
  } catch (err) {
    return { error: providerMessage(err) };
  }
}

/** AI: a short content brief for a post targeting the selected keywords. */
export async function draftPostBrief(input: { keywords: unknown }): Promise<{ ok: true; text: string } | Fail> {
  await requireUser();
  const parsed = z
    .array(
      z.object({
        keyword: keywordText,
        volume: z.number().nullable().optional(),
        kd: z.number().nullable().optional(),
        intent: z.string().max(20).nullable().optional(),
      }),
    )
    .min(1, "Select at least one keyword.")
    .max(50, "Pick at most 50 keywords for one brief.")
    .safeParse(input?.keywords);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { workspaceName, siteDomain } = await getSettings();
  const lines = parsed.data.map((k) => {
    const facts = [
      k.volume != null ? `${k.volume} searches/month` : null,
      k.kd != null ? `difficulty ${k.kd}/100` : null,
      k.intent && k.intent !== "unknown" ? `${k.intent} intent` : null,
    ].filter(Boolean);
    return `- ${k.keyword}${facts.length ? ` (${facts.join(", ")})` : ""}`;
  });
  const result = await generateText({
    instructions:
      `Write a content brief for one blog post on ${siteDomain || "our website"} (${workspaceName}) that targets the keywords in the source. ` +
      "Use this plain-text structure with short lines: Working title (under 60 characters); Primary keyword; Secondary keywords; " +
      "Search intent and who is searching (one or two sentences); Angle (what makes this post better than what ranks today); " +
      "Outline (H2 headings with one line each); Questions to answer; Internal link ideas; Meta description (under 155 characters). " +
      "Pick the primary keyword by balancing volume and difficulty. Do not invent statistics.",
    context: `Keywords:\n${lines.join("\n")}`,
    effort: "medium",
  });
  if (!result.ok) return { error: result.error };
  return { ok: true, text: result.text };
}

/* -------------------------------------------------------------------------- */
/* Site audit                                                                 */
/* -------------------------------------------------------------------------- */

/** Creates an audit, queues the crawl and kicks the job queue. */
export async function startAudit(input: { url: unknown; maxPages?: unknown }): Promise<{ ok: true; id: string } | Fail> {
  const user = await requireUser();
  const parsed = z
    .object({
      url: z.string().max(2000),
      maxPages: z.number().int().min(1).max(MAX_AUDIT_PAGES).optional(),
    })
    .safeParse(input);
  if (!parsed.success) return { error: "Enter a web address and a page limit." };
  const norm = normalizeAuditUrl(parsed.data.url);
  if ("error" in norm) return { error: norm.error };
  const blocked = await checkAuditTarget(norm.url);
  if (blocked) return { error: blocked };

  try {
    const db = await getDb();
    const [busy] = await db
      .select({ id: audits.id })
      .from(audits)
      .where(or(eq(audits.status, "queued"), eq(audits.status, "running")))
      .limit(1);
    if (busy) return { error: "An audit is already running. Wait for it to finish, then start the next one." };
    const [row] = await db
      .insert(audits)
      .values({ url: norm.url, maxPages: parsed.data.maxPages ?? DEFAULT_AUDIT_PAGES, status: "queued" })
      .returning({ id: audits.id });
    await enqueue("seo.run_audit", { auditId: row.id }, { dedupeKey: `seo:audit:${row.id}` });
    await logActivity({ module: "seo", actor: user.name, text: `Started a site audit of **${new URL(norm.url).host}**`, meta: { auditId: row.id } });
    after(() => runDueJobs());
    refresh();
    return { ok: true, id: row.id };
  } catch (err) {
    console.error("[seo] startAudit", err);
    return { error: "Couldn't start the audit. Try again." };
  }
}
