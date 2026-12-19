import "server-only";
import { and, desc, eq, gte, inArray, isNotNull, lt, lte, notInArray, or, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { activities, campaigns, channels, deals, emailSends, jobs, keywords, pageviews, people, posts, socialPosts } from "@/db/schema";
import { dayKey, dayLabel, weekdayLabel, zonedParts, zonedTime } from "@/lib/datetime";
import { formatMoney, formatNumber } from "@/lib/format";
import { DEAL_STAGES, STAGES, type Stage } from "@/components/app-pages/crm/model";
import type { HomeActivity, HomeCampaign, HomeData, HomeMetric, HomeRange, TodayItem } from "@/components/app-pages/home/types";

const DAY = 86_400_000;

const NETWORK_LABEL: Record<string, string> = {
  bluesky: "Bluesky",
  mastodon: "Mastodon",
  webhook: "Webhook",
  linkedin: "LinkedIn",
  x: "X",
  instagram: "Instagram",
  threads: "Threads",
  youtube: "YouTube",
};

/** Human label of an Email audience string (all | customers | engaged | leads | stage:x | tag:x). */
export function audienceLabel(audience: string): string {
  if (audience === "all") return "All subscribers";
  if (audience === "customers") return "Customers";
  if (audience === "engaged") return "Engaged readers";
  if (audience === "leads") return "Leads";
  if (audience.startsWith("stage:")) {
    const s = audience.slice(6) as Stage;
    return STAGES[s] ? `Stage: ${STAGES[s].label}` : audience;
  }
  if (audience.startsWith("tag:")) {
    const t = audience.slice(4);
    return t.startsWith("Direct-") ? "One-to-one" : `List: ${t}`;
  }
  return audience;
}

const pct = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : undefined);

function dayRange(now: Date, tz: string): { start: Date; end: Date } {
  const p = zonedParts(now, tz);
  const start = zonedTime(p.year, p.month, p.day, 0, 0, tz);
  // Next local midnight (DST-safe: take a time well inside tomorrow, then its midnight).
  const t = zonedParts(new Date(start.getTime() + 36 * 3_600_000), tz);
  return { start, end: zonedTime(t.year, t.month, t.day, 0, 0, tz) };
}

/** Everything the Home page shows, for the last `range` days, in the workspace time zone. */
export async function getHomeData(input: { range: HomeRange; tz: string; userName: string; workspaceName: string }): Promise<HomeData> {
  const { range, tz } = input;
  const db = await getDb();
  const now = new Date();
  const start = new Date(now.getTime() - range * DAY);
  const prevStart = new Date(now.getTime() - 2 * range * DAY);
  const n = (expr: ReturnType<typeof sql>) => sql<number>`coalesce(${expr}, 0)`.mapWith(Number);

  const inRange = (col: Parameters<typeof gte>[0], a: Date, b: Date) => and(gte(col, a), lt(col, b));

  const [
    [visitors],
    [visitorsPrev],
    [contacts],
    [contactsPrev],
    [mail],
    [mailPrev],
    [pipe],
    [kw],
    [subTotal],
    subRows,
    stageRows,
    campaignRows,
    pageRows,
    actRows,
  ] = await Promise.all([
    db.select({ v: n(sql`count(distinct ${pageviews.visitorId})`) }).from(pageviews).where(and(eq(pageviews.type, "pageview"), inRange(pageviews.createdAt, start, now))),
    db.select({ v: n(sql`count(distinct ${pageviews.visitorId})`) }).from(pageviews).where(and(eq(pageviews.type, "pageview"), inRange(pageviews.createdAt, prevStart, start))),
    db.select({ v: n(sql`count(*)`) }).from(people).where(and(gte(people.createdAt, start), lt(people.createdAt, now))),
    db.select({ v: n(sql`count(*)`) }).from(people).where(and(gte(people.createdAt, prevStart), lt(people.createdAt, start))),
    db
      .select({ sent: n(sql`count(*)`), opened: n(sql`sum(case when ${emailSends.openedAt} is not null then 1 else 0 end)`) })
      .from(emailSends)
      .where(and(eq(emailSends.status, "sent"), gte(emailSends.sentAt, start), lt(emailSends.sentAt, now))),
    db
      .select({ sent: n(sql`count(*)`), opened: n(sql`sum(case when ${emailSends.openedAt} is not null then 1 else 0 end)`) })
      .from(emailSends)
      .where(and(eq(emailSends.status, "sent"), gte(emailSends.sentAt, prevStart), lt(emailSends.sentAt, start))),
    db
      .select({ total: n(sql`sum(${deals.amount})`), count: n(sql`count(*)`), added: n(sql`sum(case when ${deals.createdAt} >= ${start.getTime()} then ${deals.amount} else 0 end)`) })
      .from(deals)
      .where(notInArray(deals.stage, ["won", "lost"])),
    db
      .select({ top: n(sql`sum(case when ${keywords.position} <= 10 then 1 else 0 end)`), prevTop: n(sql`sum(case when ${keywords.previousPosition} <= 10 then 1 else 0 end)`) })
      .from(keywords)
      .where(and(eq(keywords.tracked, true), isNotNull(keywords.position))),
    db.select({ v: n(sql`count(*)`) }).from(people).where(eq(people.subscribed, true)),
    db.select({ at: people.subscribedAt }).from(people).where(and(isNotNull(people.subscribedAt), gte(people.subscribedAt, new Date(prevStart.getTime() - DAY)))),
    db
      .select({ stage: deals.stage, count: n(sql`count(*)`), amount: n(sql`sum(${deals.amount})`) })
      .from(deals)
      .where(notInArray(deals.stage, ["won", "lost"]))
      .groupBy(deals.stage),
    db
      .select({
        id: campaigns.id,
        subject: campaigns.subject,
        audience: campaigns.audience,
        status: campaigns.status,
        recipients: campaigns.recipients,
        sentAt: campaigns.sentAt,
        scheduledAt: campaigns.scheduledAt,
        updatedAt: campaigns.updatedAt,
      })
      .from(campaigns)
      .orderBy(sql`coalesce(${campaigns.sentAt}, ${campaigns.scheduledAt}, ${campaigns.updatedAt}) desc`)
      .limit(4),
    db
      .select({ path: pageviews.path, visitors: n(sql`count(distinct ${pageviews.visitorId})`) })
      .from(pageviews)
      .where(and(eq(pageviews.type, "pageview"), inRange(pageviews.createdAt, start, now)))
      .groupBy(pageviews.path)
      .orderBy(sql`2 desc`)
      .limit(20),
    db
      .select({ id: activities.id, module: activities.module, actor: activities.actor, text: activities.text, at: activities.createdAt, personId: activities.personId })
      .from(activities)
      .where(or(sql`${activities.meta} is null`, sql`coalesce(json_extract(${activities.meta}, '$.kind'), '') <> 'edit'`))
      .orderBy(desc(activities.createdAt))
      .limit(10),
  ]);

  /* ----------------------------- metrics ----------------------------- */
  const rate = (m: { sent: number; opened: number } | undefined) => (m && m.sent ? m.opened / m.sent : null);
  const openRate = rate(mail);
  const openPrev = rate(mailPrev);
  const pipelineTotal = pipe?.total ?? 0;
  const pipelinePrev = pipelineTotal - (pipe?.added ?? 0);
  const metrics: HomeMetric[] = [
    { key: "visitors", value: visitors?.v ?? 0, delta: pct(visitors?.v ?? 0, visitorsPrev?.v ?? 0) },
    { key: "contacts", value: contacts?.v ?? 0, delta: pct(contacts?.v ?? 0, contactsPrev?.v ?? 0) },
    {
      key: "open",
      value: openRate,
      delta: openRate !== null && openPrev !== null ? Math.round((openRate - openPrev) * 1000) / 10 : undefined,
      deltaSuffix: " pts",
    },
    { key: "pipeline", value: pipelineTotal, delta: pct(pipelineTotal, pipelinePrev) },
    { key: "keywords", value: kw?.top ?? 0, delta: (kw?.top ?? 0) - (kw?.prevTop ?? 0) || undefined, deltaSuffix: "" },
  ];

  /* ----------------------------- audience ----------------------------- */
  const keys: string[] = [];
  const labels: string[] = [];
  for (let i = 2 * range - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * DAY);
    keys.push(dayKey(d, tz));
    labels.push(dayLabel(d, tz));
  }
  const counts = new Map<string, number>();
  for (const r of subRows) if (r.at) counts.set(dayKey(r.at, tz), (counts.get(dayKey(r.at, tz)) ?? 0) + 1);
  const all = keys.map((k) => counts.get(k) ?? 0);
  const series = all.slice(range);
  const previous = all.slice(0, range);

  /* ----------------------------- today ----------------------------- */
  const today = await getToday(now, tz);

  /* ----------------------------- campaigns ----------------------------- */
  const ids = campaignRows.map((c) => c.id);
  const stats = ids.length
    ? await db
        .select({ id: emailSends.campaignId, sent: n(sql`sum(case when ${emailSends.status} = 'sent' then 1 else 0 end)`), opened: n(sql`sum(case when ${emailSends.openedAt} is not null then 1 else 0 end)`) })
        .from(emailSends)
        .where(inArray(emailSends.campaignId, ids))
        .groupBy(emailSends.campaignId)
    : [];
  const recent: HomeCampaign[] = campaignRows.map((c) => {
    const s = stats.find((x) => x.id === c.id);
    return {
      id: c.id,
      subject: c.subject || "(no subject)",
      list: audienceLabel(c.audience),
      status: c.status,
      recipients: c.recipients || s?.sent || 0,
      openRate: s && s.sent ? s.opened / s.sent : null,
      date: c.sentAt ?? c.scheduledAt ?? c.updatedAt,
    };
  });

  /* ----------------------------- greeting ----------------------------- */
  const hour = zonedParts(now, tz).hour;
  const greeting = hour < 5 ? "Good evening" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const stageOrder = DEAL_STAGES.filter((s) => s.id !== "won" && s.id !== "lost");
  return {
    range,
    greeting,
    firstName: input.userName.trim().split(/\s+/)[0] || "there",
    workspaceName: input.workspaceName,
    metrics,
    audience: { total: subTotal?.v ?? 0, added: series.reduce((a, b) => a + b, 0), series, previous, labels: labels.slice(range) },
    today,
    pipeline: {
      total: pipelineTotal,
      count: pipe?.count ?? 0,
      stages: stageOrder.map((s) => {
        const r = stageRows.find((x) => x.stage === s.id);
        return { id: s.id, count: r?.count ?? 0, amount: r?.amount ?? 0 };
      }),
    },
    campaigns: recent,
    topPages: pageRows.map((r) => ({ path: r.path, visitors: r.visitors })),
    activity: actRows as HomeActivity[],
  };
}

/** Scheduled work for today across modules, in the workspace time zone. */
async function getToday(now: Date, tz: string): Promise<HomeData["today"]> {
  const db = await getDb();
  const { start, end } = dayRange(now, tz);
  const items: TodayItem[] = [];
  const within = (col: Parameters<typeof gte>[0]) => and(gte(col, start), lt(col, end));

  const [social, camps, sitePosts, closing, seoJobs] = await Promise.all([
    db
      .select({ id: socialPosts.id, text: socialPosts.text, at: socialPosts.scheduledAt, state: socialPosts.state, network: channels.network, channel: channels.name })
      .from(socialPosts)
      .innerJoin(channels, eq(socialPosts.channelId, channels.id))
      .where(and(within(socialPosts.scheduledAt), inArray(socialPosts.state, ["queue", "published", "error"])))
      .limit(40),
    db
      .select({ id: campaigns.id, subject: campaigns.subject, audience: campaigns.audience, status: campaigns.status, scheduledAt: campaigns.scheduledAt, sentAt: campaigns.sentAt, recipients: campaigns.recipients })
      .from(campaigns)
      .where(or(and(eq(campaigns.status, "scheduled"), within(campaigns.scheduledAt)), within(campaigns.sentAt)))
      .limit(20),
    db
      .select({ id: posts.id, title: posts.title, status: posts.status, scheduledAt: posts.scheduledAt, publishedAt: posts.publishedAt })
      .from(posts)
      .where(or(and(eq(posts.status, "scheduled"), within(posts.scheduledAt)), and(eq(posts.status, "published"), within(posts.publishedAt))))
      .limit(20),
    db
      .select({ id: deals.id, name: deals.name, amount: deals.amount, at: deals.closeDate })
      .from(deals)
      .where(and(within(deals.closeDate), notInArray(deals.stage, ["won", "lost"])))
      .limit(20),
    db
      .select({ id: jobs.id, type: jobs.type, at: jobs.runAt })
      .from(jobs)
      .where(and(inArray(jobs.type, ["seo.check_ranks", "seo.run_audit"]), eq(jobs.status, "pending"), gte(jobs.runAt, start), lte(jobs.runAt, end)))
      .limit(5),
  ]);

  for (const p of social) {
    const network = NETWORK_LABEL[p.network] ?? p.channel;
    items.push({
      id: `s-${p.id}`,
      at: p.at,
      module: "social",
      title: p.state === "published" ? `${network} post published` : p.state === "error" ? `${network} post failed` : `${network} post`,
      meta: p.text.replace(/\s+/g, " ").slice(0, 80),
      href: "/app/social",
    });
  }
  for (const c of camps) {
    const at = c.status === "scheduled" ? c.scheduledAt : c.sentAt;
    if (!at) continue;
    items.push({
      id: `c-${c.id}`,
      at,
      module: "email",
      title: c.status === "scheduled" ? "Campaign sends" : "Campaign sent",
      meta: `${c.subject || "(no subject)"} to ${c.recipients ? formatNumber(c.recipients) : audienceLabel(c.audience).toLowerCase()}`,
      href: "/app/email",
    });
  }
  for (const p of sitePosts) {
    const at = p.status === "scheduled" ? p.scheduledAt : p.publishedAt;
    if (!at) continue;
    items.push({ id: `p-${p.id}`, at, module: "site", title: p.status === "scheduled" ? "Post goes live" : "Post published", meta: p.title || "Untitled post", href: "/app/site" });
  }
  for (const d of closing) {
    if (!d.at) continue;
    items.push({ id: `d-${d.id}`, at: d.at, module: "crm", title: "Deal closes", meta: `${d.name}${d.amount ? ` · ${formatMoney(d.amount)}` : ""}`, href: `/app/crm/pipeline?deal=${d.id}` });
  }
  for (const j of seoJobs) {
    items.push({ id: `j-${j.id}`, at: j.at, module: "seo", title: j.type === "seo.run_audit" ? "Site audit" : "Rank check", meta: j.type === "seo.run_audit" ? "Crawl the website" : "Tracked keywords", href: j.type === "seo.run_audit" ? "/app/seo/audit" : "/app/seo" });
  }
  items.sort((a, b) => a.at.getTime() - b.at.getTime());
  // At most 8 rows: everything still ahead first, then the latest of what already happened.
  const upcoming = items.filter((i) => i.at.getTime() > now.getTime()).slice(0, 8);
  const past = items.filter((i) => i.at.getTime() <= now.getTime());
  const shown = [...past.slice(Math.max(0, past.length - (8 - upcoming.length))), ...upcoming];
  return { label: `${weekdayLabel(now, tz)}, ${dayLabel(now, tz)}`, items: shown, now };
}
