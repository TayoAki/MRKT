import "server-only";
import { and, count, desc, eq, gte, inArray, isNotNull, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  automationRuns,
  automations,
  campaigns,
  companies,
  emailEvents,
  emailSends,
  outbox,
  people,
  PERSON_STAGES,
  posts,
  type AutomationStep,
} from "@/db/schema";
import { dayKey, dayLabel, weekdayLabel, zonedParts, zonedTime } from "@/lib/datetime";
import { formatCompact, formatNumber, formatPercent } from "@/lib/format";
import { aiEnabled } from "@/server/ai";
import { mailMode } from "@/server/mailer";
import { appUrl, getSettings } from "@/server/settings";
import type {
  AutomationsData,
  AutomationStats,
  BestTime,
  CampaignReport,
  CampaignRow,
  CampaignStatsRow,
  CampaignStatus,
  ComposerData,
  EmailKpi,
  EmailOverviewData,
  EmailPeriodData,
  OutboxData,
  SeriesPoint,
} from "@/components/app-pages/email/types";
import { allTags, audienceCount, audienceLabel, audienceOptions, directLabel, isDirectAudience } from "./audiences";
import { templateOverheadBytes } from "./render";
import { renderSettings } from "./send";

/* ------------------------------------------------------------------ */
/* Days in the workspace time zone                                     */
/* ------------------------------------------------------------------ */

type Day = { key: string; start: Date; end: Date; point: SeriesPoint };

/** The last `n` calendar days in `tz`, oldest first; the last one is today (ending now). */
function lastDays(n: number, tz: string, now = new Date()): Day[] {
  const t = zonedParts(now, tz);
  const out: Day[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(t.year, t.month - 1, t.day - i));
    const next = new Date(Date.UTC(t.year, t.month - 1, t.day - i + 1));
    const start = zonedTime(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 0, 0, tz);
    const end = i === 0 ? now : zonedTime(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), 0, 0, tz);
    const key = dayKey(start, tz);
    out.push({ key, start, end, point: { key, label: dayLabel(start, tz), title: `${weekdayLabel(start, tz)}, ${dayLabel(start, tz)}` } });
  }
  return out;
}

const rate = (n: number, d: number): number | null => (d > 0 ? n / d : null);

/* ------------------------------------------------------------------ */
/* Campaign stats                                                      */
/* ------------------------------------------------------------------ */

async function statsFor(ids: string[]): Promise<Map<string, CampaignStatsRow>> {
  const out = new Map<string, CampaignStatsRow>();
  if (!ids.length) return out;
  const db = await getDb();
  const [rows, unsubs] = await Promise.all([
    db
      .select({
        id: emailSends.campaignId,
        total: count(),
        delivered: sql<number>`sum(case when ${emailSends.status} = 'sent' then 1 else 0 end)`,
        bounced: sql<number>`sum(case when ${emailSends.status} in ('failed', 'bounced') then 1 else 0 end)`,
        opened: sql<number>`sum(case when ${emailSends.openedAt} is not null then 1 else 0 end)`,
        clicked: sql<number>`sum(case when ${emailSends.clickedAt} is not null then 1 else 0 end)`,
      })
      .from(emailSends)
      .where(inArray(emailSends.campaignId, ids))
      .groupBy(emailSends.campaignId),
    db
      .select({ id: emailSends.campaignId, n: sql<number>`count(distinct ${emailEvents.sendId})` })
      .from(emailEvents)
      .innerJoin(emailSends, eq(emailSends.id, emailEvents.sendId))
      .where(and(eq(emailEvents.type, "unsubscribe"), inArray(emailSends.campaignId, ids)))
      .groupBy(emailSends.campaignId),
  ]);
  const unsubBy = new Map(unsubs.map((u) => [u.id, Number(u.n ?? 0)]));
  for (const id of ids) {
    const r = rows.find((x) => x.id === id);
    const delivered = Number(r?.delivered ?? 0);
    const opened = Number(r?.opened ?? 0);
    const clicked = Number(r?.clicked ?? 0);
    out.set(id, {
      recipients: Number(r?.total ?? 0),
      delivered,
      opened,
      clicked,
      unsubscribed: unsubBy.get(id) ?? 0,
      bounced: Number(r?.bounced ?? 0),
      openRate: rate(opened, delivered),
      clickRate: rate(clicked, delivered),
    });
  }
  return out;
}

type CampaignRecord = typeof campaigns.$inferSelect;

async function toRows(list: CampaignRecord[]): Promise<CampaignRow[]> {
  const stats = await statsFor(list.map((c) => c.id));
  const counts = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const c of list) {
    if ((c.status === "draft" || c.status === "scheduled") && !counts.has(c.audience)) counts.set(c.audience, await audienceCount(c.audience));
    if (isDirectAudience(c.audience) && !labels.has(c.audience)) labels.set(c.audience, (await directLabel(c.audience))?.label ?? "Direct email");
  }
  return list.map((c) => {
    const s = stats.get(c.id)!;
    const pending = c.status === "draft" || c.status === "scheduled";
    return {
      ...s,
      recipients: pending ? (c.publishTo === "web" ? 0 : (counts.get(c.audience) ?? 0)) : Math.max(s.recipients, c.recipients),
      id: c.id,
      subject: c.subject,
      audience: c.audience,
      audienceLabel: c.publishTo === "web" ? "Website only" : (labels.get(c.audience) ?? audienceLabel(c.audience)),
      status: c.status as CampaignStatus,
      publishTo: c.publishTo,
      scheduledAt: c.scheduledAt,
      sentAt: c.sentAt,
      updatedAt: c.updatedAt,
    };
  });
}

export async function listCampaigns(): Promise<CampaignRow[]> {
  const db = await getDb();
  const list = await db
    .select()
    .from(campaigns)
    .orderBy(sql`coalesce(${campaigns.sentAt}, ${campaigns.scheduledAt}, ${campaigns.updatedAt}) desc`);
  return toRows(list);
}

export async function getCampaignReport(id: string): Promise<CampaignReport | null> {
  const db = await getDb();
  const [c] = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
  if (!c) return null;
  const [[row], links, opens, [failed], post] = await Promise.all([
    toRows([c]),
    db
      .select({ url: emailEvents.url, clicks: count(), people: sql<number>`count(distinct ${emailEvents.sendId})` })
      .from(emailEvents)
      .innerJoin(emailSends, eq(emailSends.id, emailEvents.sendId))
      .where(and(eq(emailSends.campaignId, id), eq(emailEvents.type, "click"), isNotNull(emailEvents.url)))
      .groupBy(emailEvents.url)
      .orderBy(desc(count()))
      .limit(8),
    db
      .select({
        personId: emailSends.personId,
        email: sql<string>`coalesce(${people.email}, ${emailSends.email})`,
        firstName: people.firstName,
        lastName: people.lastName,
        at: emailSends.openedAt,
      })
      .from(emailSends)
      .leftJoin(people, eq(people.id, emailSends.personId))
      .where(and(eq(emailSends.campaignId, id), isNotNull(emailSends.openedAt)))
      .orderBy(desc(emailSends.openedAt))
      .limit(8),
    db.select({ n: count() }).from(emailSends).where(and(eq(emailSends.campaignId, id), eq(emailSends.status, "failed"))),
    c.postId ? db.select({ slug: posts.slug }).from(posts).where(eq(posts.id, c.postId)).limit(1) : Promise.resolve([]),
  ]);
  return {
    campaign: row,
    topLinks: links.map((l) => ({ url: l.url ?? "", clicks: l.clicks, people: Number(l.people ?? 0) })),
    recentOpens: opens.map((o) => ({
      personId: o.personId,
      email: o.email,
      name: `${o.firstName ?? ""} ${o.lastName ?? ""}`.trim() || o.email,
      at: o.at!,
    })),
    failed: failed?.n ?? 0,
    postSlug: post[0]?.slug ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

function pctChange(cur: number, prev: number): { change: string; good: boolean | null } {
  if (prev === 0) return { change: cur > 0 ? "New" : "—", good: null };
  const p = Math.round((cur / prev - 1) * 100);
  return { change: `${p >= 0 ? "+" : "−"}${Math.abs(p)}%`, good: p >= 0 };
}

function pointChange(cur: number | null, prev: number | null, digits: number, higherIsBetter: boolean): { change: string; good: boolean | null } {
  if (cur === null || prev === null) return { change: "—", good: null };
  const d = (cur - prev) * 100;
  const shown = Math.abs(d).toFixed(digits).replace(/\.?0+$/, "") || "0";
  const good = d === 0 ? true : higherIsBetter ? d > 0 : d < 0;
  return { change: `${d >= 0 ? "+" : "−"}${shown}%`, good };
}

type SendFacts = { createdAt: Date; sentAt: Date | null; status: string; openedAt: Date | null; clickedAt: Date | null };

function kpisFor(sends: SendFacts[], unsubs: Date[], from: Date, to: Date, prevFrom: Date): EmailKpi[] {
  const inRange = (d: Date | null, a: Date, b: Date) => !!d && d >= a && d < b;
  const facts = (a: Date, b: Date) => {
    const created = sends.filter((s) => inRange(s.sentAt ?? s.createdAt, a, b));
    const delivered = created.filter((s) => s.status === "sent");
    const bounced = created.filter((s) => s.status === "failed" || s.status === "bounced").length;
    return {
      total: created.length,
      delivered: delivered.length,
      bounced,
      opened: delivered.filter((s) => s.openedAt).length,
      clicked: delivered.filter((s) => s.clickedAt).length,
      unsubs: unsubs.filter((u) => u >= a && u < b).length,
    };
  };
  const cur = facts(from, new Date(to.getTime() + 1));
  const prev = facts(prevFrom, from);
  const r = (n: number, d: number) => (d > 0 ? n / d : null);
  const pct = (v: number | null, digits = 1) => (v === null ? "—" : formatPercent(v, digits));
  const sentValue = cur.delivered >= 1000 ? formatCompact(cur.delivered) : formatNumber(cur.delivered);
  return [
    { label: "Sent", value: sentValue, ...pctChange(cur.delivered, prev.delivered) },
    { label: "Delivered", value: pct(r(cur.delivered, cur.total)), ...pointChange(r(cur.delivered, cur.total), r(prev.delivered, prev.total), 1, true) },
    { label: "Opened", value: pct(r(cur.opened, cur.delivered)), ...pointChange(r(cur.opened, cur.delivered), r(prev.opened, prev.delivered), 1, true) },
    { label: "Clicked", value: pct(r(cur.clicked, cur.delivered)), ...pointChange(r(cur.clicked, cur.delivered), r(prev.clicked, prev.delivered), 1, true) },
    { label: "Bounced", value: pct(r(cur.bounced, cur.total)), ...pointChange(r(cur.bounced, cur.total), r(prev.bounced, prev.total), 1, false) },
    { label: "Unsubscribed", value: pct(r(cur.unsubs, cur.delivered), 2), ...pointChange(r(cur.unsubs, cur.delivered), r(prev.unsubs, prev.delivered), 2, false) },
  ];
}

export async function getEmailOverview(): Promise<EmailOverviewData> {
  const db = await getDb();
  const settings = await getSettings();
  const tz = settings.timezone;
  const now = new Date();
  const days = lastDays(60, tz, now);
  const since = days[0].start;

  const [subs, sends, unsubRows] = await Promise.all([
    db
      .select({ subscribed: people.subscribed, subscribedAt: people.subscribedAt, unsubscribedAt: people.unsubscribedAt, createdAt: people.createdAt })
      .from(people)
      .where(or(eq(people.subscribed, true), isNotNull(people.unsubscribedAt))),
    db
      .select({ createdAt: emailSends.createdAt, sentAt: emailSends.sentAt, status: emailSends.status, openedAt: emailSends.openedAt, clickedAt: emailSends.clickedAt })
      .from(emailSends)
      .where(or(gte(emailSends.sentAt, since), and(gte(emailSends.createdAt, since), sql`${emailSends.sentAt} is null`))),
    db.select({ at: emailEvents.createdAt }).from(emailEvents).where(and(eq(emailEvents.type, "unsubscribe"), gte(emailEvents.createdAt, since))),
  ]);

  // Subscription intervals [start, end).
  const intervals = subs
    .map((p) => {
      const start = (p.subscribedAt ?? p.createdAt).getTime();
      const end = p.subscribed ? Infinity : (p.unsubscribedAt?.getTime() ?? 0);
      return { start, end };
    })
    .filter((i) => i.end > i.start);
  const subscribedAt = (t: number) => intervals.reduce((n, i) => n + (i.start <= t && t < i.end ? 1 : 0), 0);
  const total = subs.filter((p) => p.subscribed).length;

  const sentByDay = new Map<string, number>();
  for (const s of sends) {
    if (s.status !== "sent" || !s.sentAt) continue;
    const k = dayKey(s.sentAt, tz);
    sentByDay.set(k, (sentByDay.get(k) ?? 0) + 1);
  }
  const unsubs = unsubRows.map((u) => u.at);

  const period = (n: number, span: string): EmailPeriodData => {
    const cur = days.slice(days.length - n);
    const prev = days.slice(days.length - 2 * n, days.length - n);
    const subsCur = cur.map((d) => subscribedAt(d.end.getTime() - 1));
    const subsPrev = prev.map((d) => subscribedAt(d.end.getTime() - 1));
    const atStart = subscribedAt(cur[0].start.getTime() - 1);
    const lo = Math.min(...subsCur, ...subsPrev);
    const hi = Math.max(...subsCur, ...subsPrev);
    const pad = Math.max((hi - lo) * 0.6, 4);
    const floor = Math.max(0, Math.floor((lo - pad) / 10) * 10);
    const sentCur = cur.map((d) => sentByDay.get(d.key) ?? 0);
    const sentPrev = prev.map((d) => sentByDay.get(d.key) ?? 0);
    return {
      span,
      kpis: kpisFor(sends, unsubs, cur[0].start, now, prev[0].start),
      subscribers: { total, gained: total - atStart, current: subsCur, previous: subsPrev, days: cur.map((d) => d.point), floor },
      sent: {
        total: sentCur.reduce((a, b) => a + b, 0),
        previousTotal: sentPrev.reduce((a, b) => a + b, 0),
        current: sentCur,
        previous: sentPrev,
        days: cur.map((d) => d.point),
        previousDays: prev.map((d) => d.point),
      },
    };
  };

  return {
    newsletterName: settings.newsletterName,
    subscribers: total,
    periods: { "7d": period(7, "7 days"), "30d": period(30, "30 days") },
  };
}

/* ------------------------------------------------------------------ */
/* Composer                                                            */
/* ------------------------------------------------------------------ */

const BEST_MIN_OPENS = 30;

/** Opens over the last 90 days by weekday × 3-hour slot (6 AM–midnight) in the workspace time zone. */
async function bestTime(tz: string): Promise<BestTime> {
  const db = await getDb();
  const since = new Date(Date.now() - 90 * 86_400_000);
  const rows = await db.select({ at: emailSends.openedAt }).from(emailSends).where(gte(emailSends.openedAt, since));
  const grid = Array.from({ length: 7 }, () => Array<number>(6).fill(0));
  let opens = 0;
  for (const r of rows) {
    if (!r.at) continue;
    const p = zonedParts(r.at, tz);
    if (p.hour < 6) continue;
    const day = (p.weekday + 6) % 7; // Mon = 0
    grid[day][Math.min(5, Math.floor((p.hour - 6) / 3))] += 1;
    opens += 1;
  }
  if (opens < BEST_MIN_OPENS) return null;
  let peak = { day: 0, slot: 0 };
  let max = 0;
  grid.forEach((row, d) =>
    row.forEach((v, s) => {
      if (v > max) {
        max = v;
        peak = { day: d, slot: s };
      }
    }),
  );
  return { grid: grid.map((row) => row.map((v) => Math.round((v / max) * 100) / 100)), opens, peak };
}

/** The contact previews fill merge tags with: a subscribed person with a first name and a company. */
export async function getSampleContact(): Promise<{ firstName: string; lastName: string; email: string; city: string | null; company: string | null }> {
  const db = await getDb();
  const [p] = await db
    .select({ firstName: people.firstName, lastName: people.lastName, email: people.email, city: people.city, company: companies.name })
    .from(people)
    .leftJoin(companies, eq(companies.id, people.companyId))
    .where(and(eq(people.subscribed, true), sql`${people.firstName} <> ''`, isNotNull(people.companyId)))
    .orderBy(desc(people.score), people.createdAt)
    .limit(1);
  return p ?? { firstName: "Alex", lastName: "Example", email: "alex@example.com", city: null, company: "Example Co" };
}

export async function getComposerData(id: string): Promise<ComposerData | null> {
  const db = await getDb();
  const [c] = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
  if (!c) return null;
  const settings = await getSettings();
  const [audiences, unsubscribed, best, sample, stats, post] = await Promise.all([
    audienceOptions(settings.newsletterName || settings.workspaceName, c.audience),
    db
      .select({ n: count() })
      .from(people)
      .where(and(eq(people.subscribed, false), isNotNull(people.unsubscribedAt)))
      .then((r) => r[0]?.n ?? 0),
    bestTime(settings.timezone),
    getSampleContact(),
    c.status === "draft" ? Promise.resolve(null) : statsFor([c.id]).then((m) => m.get(c.id) ?? null),
    c.postId ? db.select({ slug: posts.slug }).from(posts).where(eq(posts.id, c.postId)).limit(1) : Promise.resolve([]),
  ]);
  return {
    campaign: {
      id: c.id,
      subject: c.subject,
      previewText: c.previewText,
      fromName: c.fromName ?? settings.fromName,
      fromEmail: c.fromEmail || settings.fromEmail,
      bodyHtml: c.bodyHtml,
      audience: c.audience,
      status: c.status as CampaignStatus,
      publishTo: (["both", "email", "web"].includes(c.publishTo) ? c.publishTo : "email") as "both" | "email" | "web",
      scheduledAt: c.scheduledAt,
      sentAt: c.sentAt,
      recipients: c.recipients,
    },
    audiences,
    unsubscribed,
    sample,
    defaults: {
      fromName: settings.fromName,
      fromEmail: settings.fromEmail,
      siteDomain: settings.siteDomain,
      newsletterName: settings.newsletterName,
      workspaceName: settings.workspaceName,
      postalAddress: settings.postalAddress,
    },
    templateBytes: templateOverheadBytes(renderSettings(settings), appUrl()),
    bestTime: best,
    stats,
    aiEnabled: aiEnabled(),
    postSlug: post[0]?.slug ?? null,
  };
}

/* ------------------------------------------------------------------ */
/* Outbox                                                              */
/* ------------------------------------------------------------------ */

export async function getOutbox(selectedId: string | null): Promise<OutboxData> {
  const db = await getDb();
  const [items, [total]] = await Promise.all([
    db
      .select({ id: outbox.id, to: outbox.to, from: outbox.from, subject: outbox.subject, createdAt: outbox.createdAt })
      .from(outbox)
      .orderBy(desc(outbox.createdAt))
      .limit(200),
    db.select({ n: count() }).from(outbox),
  ]);
  const pick = selectedId && items.some((i) => i.id === selectedId) ? selectedId : (items[0]?.id ?? null);
  let selected: OutboxData["selected"] = null;
  if (pick) {
    const [row] = await db.select().from(outbox).where(eq(outbox.id, pick)).limit(1);
    if (row) {
      // Tracking links point at the public URL; in the preview make them relative to this app so
      // clicks (and the open pixel) work wherever MRKT runs.
      const base = appUrl();
      // The open pixel is left out, so reading the outbox doesn't count as opens; clicks still do.
      const html = row.html
        .split(`${base}/api/t/`)
        .join("/api/t/")
        .split(`${base}/unsubscribe/`)
        .join("/unsubscribe/")
        .replace(/<img src="\/api\/t\/o\/[^"]*"[^>]*>/g, "");
      selected = { id: row.id, to: row.to, from: row.from, subject: row.subject, createdAt: row.createdAt, html };
    }
  }
  return { mode: mailMode(), items, total: total?.n ?? 0, selected };
}

/* ------------------------------------------------------------------ */
/* Automations                                                         */
/* ------------------------------------------------------------------ */

function listKeys(steps: AutomationStep[], key = "root", out = new Map<string, string>()): Map<string, string> {
  for (const s of steps) {
    out.set(s.id, key);
    if (s.type === "condition") {
      listKeys(s.yes ?? [], `${s.id}:yes`, out);
      listKeys(s.no ?? [], `${s.id}:no`, out);
    }
  }
  return out;
}

async function automationStats(automationId: string, steps: AutomationStep[]): Promise<AutomationStats> {
  const db = await getDb();
  const [runs, sends] = await Promise.all([
    db.select({ path: automationRuns.path, status: automationRuns.status }).from(automationRuns).where(eq(automationRuns.automationId, automationId)),
    db
      .select({
        stepId: emailSends.automationStepId,
        sent: sql<number>`sum(case when ${emailSends.status} = 'sent' then 1 else 0 end)`,
        opened: sql<number>`sum(case when ${emailSends.openedAt} is not null then 1 else 0 end)`,
        clicked: sql<number>`sum(case when ${emailSends.clickedAt} is not null then 1 else 0 end)`,
      })
      .from(emailSends)
      .where(and(eq(emailSends.automationId, automationId), isNotNull(emailSends.automationStepId)))
      .groupBy(emailSends.automationStepId),
  ]);
  const keys = listKeys(steps);
  const stats: AutomationStats = { entered: runs.length, inFlow: 0, finished: 0, failed: 0, exited: 0, steps: {}, ends: {} };
  const bump = (id: string, field: "reached" | "yes" | "no") => {
    const s = (stats.steps[id] ??= { reached: 0 });
    s[field] = (s[field] ?? 0) + 1;
  };
  for (const r of runs) {
    if (r.status === "active" || r.status === "waiting") stats.inFlow += 1;
    else if (r.status === "finished") stats.finished += 1;
    else if (r.status === "failed") stats.failed += 1;
    else if (r.status === "exited") stats.exited += 1;
    for (const entry of r.path ?? []) {
      const m = /^(.+):(yes|no)$/.exec(entry);
      if (m) {
        bump(m[1], "reached");
        bump(m[1], m[2] as "yes" | "no");
      } else bump(entry, "reached");
    }
    if (r.status === "finished") {
      const last = r.path?.[r.path.length - 1];
      const key = !last ? "root" : /:(yes|no)$/.test(last) ? last : (keys.get(last) ?? null);
      if (key) stats.ends[key] = (stats.ends[key] ?? 0) + 1;
    }
  }
  for (const s of sends) {
    if (!s.stepId) continue;
    const st = (stats.steps[s.stepId] ??= { reached: 0 });
    st.sent = Number(s.sent ?? 0);
    st.opened = Number(s.opened ?? 0);
    st.clicked = Number(s.clicked ?? 0);
  }
  return stats;
}

export async function getAutomationsData(id: string | null): Promise<AutomationsData> {
  const db = await getDb();
  const list = await db
    .select({ id: automations.id, name: automations.name, status: automations.status, trigger: automations.trigger, steps: automations.steps })
    .from(automations)
    .orderBy(automations.createdAt);
  const current = (id && list.find((a) => a.id === id)) || list[0] || null;
  const tags = await allTags();
  return {
    list: list.map((a) => ({ id: a.id, name: a.name, status: a.status, trigger: a.trigger })),
    current: current ? { ...current, steps: current.steps ?? [] } : null,
    stats: current ? await automationStats(current.id, current.steps ?? []) : { entered: 0, inFlow: 0, finished: 0, failed: 0, exited: 0, steps: {}, ends: {} },
    tags,
    stages: [...PERSON_STAGES],
  };
}
