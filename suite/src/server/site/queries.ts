import "server-only";
import { and, count, eq, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import { activities, campaigns, channels, emailSends, pageviews, people, posts } from "@/db/schema";
import { getSettings } from "@/server/settings";
import { DEFAULT_TAGS, isAutoSlug } from "@/components/app-pages/site/post-meta";
import type {
  AudienceOption,
  EditorPost,
  PostFilters,
  PostListData,
  PostListItem,
  PostView,
  PublishOptions,
} from "@/components/app-pages/site/types";
import { readMinutes } from "./sanitize";

/** Read side of the Website module: posts list with live metrics, editor data, publish options. */

export const PAGE_SIZE = 20;
const VIEWS: PostView[] = ["all", "drafts", "scheduled", "published"];

/** Parses the posts list search params (`?view=&tag=&author=&q=&limit=`). */
export function parsePostFilters(sp: Record<string, string | string[] | undefined>): { filters: PostFilters; limit: number } {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  };
  const view = VIEWS.includes(one("view") as PostView) ? (one("view") as PostView) : "all";
  const limit = Math.min(500, Math.max(PAGE_SIZE, Math.round(Number(one("limit")) || PAGE_SIZE)));
  return {
    filters: { view, tag: one("tag").slice(0, 60) || null, author: one("author").slice(0, 80) || null, q: one("q").slice(0, 120) },
    limit,
  };
}

/** Sort key: publish date for published posts, the scheduled time, else the last edit. */
const sortDate = sql`coalesce(${posts.publishedAt}, ${posts.scheduledAt}, ${posts.updatedAt})`;

function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
}

function filterWhere(f: PostFilters): SQL | undefined {
  const conds: SQL[] = [];
  if (f.view === "drafts") conds.push(eq(posts.status, "draft"));
  if (f.view === "scheduled") conds.push(eq(posts.status, "scheduled"));
  if (f.view === "published") conds.push(eq(posts.status, "published"));
  if (f.tag) conds.push(eq(posts.tag, f.tag));
  if (f.author) conds.push(eq(posts.authorName, f.author));
  if (f.q) {
    const p = likePattern(f.q);
    conds.push(sql`(${posts.title} LIKE ${p} ESCAPE '\\' OR ${posts.excerpt} LIKE ${p} ESCAPE '\\' OR ${posts.slug} LIKE ${p} ESCAPE '\\')`);
  }
  return conds.length ? and(...conds) : undefined;
}

export async function listPosts(filters: PostFilters, limit = PAGE_SIZE): Promise<PostListData> {
  const db = await getDb();
  const where = filterWhere(filters);
  const [rows, [matching], [total], tagRows, authorRows] = await Promise.all([
    db.select().from(posts).where(where).orderBy(sql`${sortDate} desc`).limit(limit),
    db.select({ n: count() }).from(posts).where(where),
    db.select({ n: count() }).from(posts),
    db.selectDistinct({ tag: posts.tag }).from(posts).where(isNotNull(posts.tag)),
    db.selectDistinct({ author: posts.authorName }).from(posts).where(isNotNull(posts.authorName)),
  ]);
  const metrics = await postMetrics(rows);
  const items: PostListItem[] = rows.map((p) => {
    const m = metrics.get(p.id);
    const live = p.status === "published";
    return {
      id: p.id,
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      status: p.status,
      tag: p.tag,
      featured: p.featured,
      authorName: p.authorName,
      cover: p.cover,
      publishedAt: p.publishedAt,
      scheduledAt: p.scheduledAt,
      updatedAt: p.updatedAt,
      readMinutes: readMinutes(p.html),
      emailed: Boolean(p.newsletterCampaignId) || Boolean(m?.emailed),
      visitors: live ? (m?.visitors ?? 0) : null,
      openRate: m?.delivered ? m.opened / m.delivered : null,
      clicks: m?.emailed ? m.clicked : null,
      members: live ? (m?.members ?? 0) : null,
    };
  });
  return {
    rows: items,
    matching: matching?.n ?? 0,
    total: total?.n ?? 0,
    limit,
    tags: tagRows.map((r) => r.tag!).filter(Boolean).sort((a, b) => a.localeCompare(b)),
    authors: authorRows.map((r) => r.author!).filter(Boolean).sort((a, b) => a.localeCompare(b)),
    filters,
  };
}

type Metric = { visitors: number; members: number; emailed: boolean; delivered: number; opened: number; clicked: number };

/**
 * Live numbers for a page of posts:
 * - visitors: distinct analytics visitors on /blog/<slug> (with or without a trailing slash)
 * - newsletter: delivered / opened / clicked sends of campaigns made from the post
 * - members: distinct people whose "subscribed" activity came from the post's page
 */
export async function postMetrics(
  rows: Array<{ id: string; slug: string; status: string; newsletterCampaignId: string | null }>,
): Promise<Map<string, Metric>> {
  const out = new Map<string, Metric>();
  if (!rows.length) return out;
  const db = await getDb();
  for (const r of rows) out.set(r.id, { visitors: 0, members: 0, emailed: false, delivered: 0, opened: 0, clicked: 0 });

  const ids = rows.map((r) => r.id);
  const bySlugPath = new Map(rows.filter((r) => r.status === "published").map((r) => [`/blog/${r.slug}`, r.id]));
  const normalizedPath = sql<string>`rtrim(${pageviews.path}, '/')`;
  const postIdInMeta = sql<string>`json_extract(${activities.meta}, '$.postId')`;
  const campaignIds = rows.map((r) => r.newsletterCampaignId).filter((x): x is string => Boolean(x));

  const [visits, joins, linked] = await Promise.all([
    bySlugPath.size
      ? db
          .select({ path: normalizedPath, n: sql<number>`count(distinct ${pageviews.visitorId})` })
          .from(pageviews)
          .where(and(eq(pageviews.type, "pageview"), inArray(normalizedPath, [...bySlugPath.keys()])))
          .groupBy(normalizedPath)
      : Promise.resolve([]),
    db
      .select({ postId: postIdInMeta, n: sql<number>`count(distinct ${activities.personId})` })
      .from(activities)
      .where(
        and(
          eq(activities.module, "site"),
          isNotNull(activities.personId),
          sql`json_extract(${activities.meta}, '$.event') = 'subscribed'`,
          inArray(postIdInMeta, ids),
        ),
      )
      .groupBy(postIdInMeta),
    db
      .select({ id: campaigns.id, postId: campaigns.postId })
      .from(campaigns)
      .where(campaignIds.length ? or(inArray(campaigns.postId, ids), inArray(campaigns.id, campaignIds)) : inArray(campaigns.postId, ids)),
  ]);

  for (const v of visits) {
    const id = bySlugPath.get(v.path);
    if (id) out.get(id)!.visitors = Number(v.n) || 0;
  }
  for (const j of joins) {
    const m = out.get(j.postId);
    if (m) m.members = Number(j.n) || 0;
  }

  const campaignToPost = new Map<string, string>();
  for (const c of linked) {
    const postId = c.postId && out.has(c.postId) ? c.postId : rows.find((r) => r.newsletterCampaignId === c.id)?.id;
    if (postId) {
      campaignToPost.set(c.id, postId);
      out.get(postId)!.emailed = true;
    }
  }
  if (campaignToPost.size) {
    const stats = await db
      .select({
        campaignId: emailSends.campaignId,
        delivered: sql<number>`sum(case when ${emailSends.status} = 'sent' then 1 else 0 end)`,
        opened: sql<number>`sum(case when ${emailSends.openedAt} is not null then 1 else 0 end)`,
        clicked: sql<number>`sum(case when ${emailSends.clickedAt} is not null then 1 else 0 end)`,
      })
      .from(emailSends)
      .where(inArray(emailSends.campaignId, [...campaignToPost.keys()]))
      .groupBy(emailSends.campaignId);
    for (const s of stats) {
      const m = out.get(campaignToPost.get(s.campaignId!)!);
      if (!m) continue;
      m.delivered += Number(s.delivered) || 0;
      m.opened += Number(s.opened) || 0;
      m.clicked += Number(s.clicked) || 0;
    }
  }
  return out;
}

/** The post as the editor needs it, or null. */
export async function getEditorPost(id: string): Promise<EditorPost | null> {
  const db = await getDb();
  const [p] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!p) return null;
  let emailed = Boolean(p.newsletterCampaignId);
  if (!emailed) {
    const [c] = await db.select({ id: campaigns.id }).from(campaigns).where(eq(campaigns.postId, p.id)).limit(1);
    emailed = Boolean(c);
  }
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    autoSlug: p.status === "draft" && (isAutoSlug(p.slug, p.title) || (!p.title && p.slug.startsWith("untitled"))),
    excerpt: p.excerpt,
    html: p.html,
    tag: p.tag,
    cover: p.cover,
    featured: p.featured,
    authorName: p.authorName ?? "",
    status: p.status,
    publishedAt: p.publishedAt,
    scheduledAt: p.scheduledAt,
    emailed,
    updatedAt: p.updatedAt,
  };
}

/** Subscriber counts per audience. Mirrors the Email module's audiences (all / customers / engaged = opened or clicked in 30 days). */
export async function audienceOptions(): Promise<AudienceOption[]> {
  const db = await getDb();
  const cutoff = new Date(Date.now() - 30 * 86_400_000);
  const engaged = sql`exists (select 1 from ${emailSends} where ${emailSends.personId} = ${people.id} and (${emailSends.openedAt} > ${cutoff.getTime()} or ${emailSends.clickedAt} > ${cutoff.getTime()}))`;
  const [[all], [customers], [active]] = await Promise.all([
    db.select({ n: count() }).from(people).where(eq(people.subscribed, true)),
    db.select({ n: count() }).from(people).where(and(eq(people.subscribed, true), eq(people.stage, "customer"))),
    db.select({ n: count() }).from(people).where(and(eq(people.subscribed, true), engaged)),
  ]);
  return [
    { id: "all", label: "All subscribers", description: "Everyone subscribed to the newsletter", count: all?.n ?? 0 },
    { id: "customers", label: "Customers", description: "Subscribers at the Customer stage in CRM", count: customers?.n ?? 0 },
    { id: "engaged", label: "Engaged readers", description: "Opened or clicked in the last 30 days", count: active?.n ?? 0 },
  ];
}

export async function countPublished(): Promise<number> {
  const db = await getDb();
  const [row] = await db.select({ n: count() }).from(posts).where(eq(posts.status, "published"));
  return row?.n ?? 0;
}

/** Tags in use plus the defaults, for the editor's tag picker. */
export async function tagOptions(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.selectDistinct({ tag: posts.tag }).from(posts).where(isNotNull(posts.tag));
  const set = new Set([...DEFAULT_TAGS, ...rows.map((r) => r.tag!).filter(Boolean)]);
  return [...set];
}

/** Everything the publish flow offers: audiences with live counts and the active social channels (ids and names only). */
export async function publishOptions(): Promise<PublishOptions> {
  const db = await getDb();
  const [audiences, chans, settings, publishedCount, tags] = await Promise.all([
    audienceOptions(),
    db
      .select({ id: channels.id, name: channels.name, network: channels.network, handle: channels.handle })
      .from(channels)
      .where(eq(channels.status, "active")),
    getSettings(),
    countPublished(),
    tagOptions(),
  ]);
  return {
    audiences,
    channels: chans,
    newsletterName: settings.newsletterName,
    siteDomain: settings.siteDomain,
    publishedCount,
    tags,
  };
}
