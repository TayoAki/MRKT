import "server-only";
import { and, count, eq, inArray, like, ne, or } from "drizzle-orm";
import { getDb } from "@/db";
import { campaigns, channels, posts } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { cancelJobs, enqueue } from "@/server/jobs/queue";
import { COVER_GRADIENTS, RESERVED_SLUGS, normalizeCover, slugify } from "@/components/app-pages/site/post-meta";
import { PlatformError } from "@/server/platform/errors";
import { sanitizePostHtml } from "./sanitize";

/**
 * Write side of the Website module. Server Actions (src/app/app/site/actions.ts) and the
 * `site.publish_scheduled` job call these; they throw PlatformError with a sentence-case
 * message the caller can show.
 */

export type Audience = "all" | "customers" | "engaged";
export type DeliveryOptions = {
  /** Put the post on the site. */
  publish: boolean;
  /** Send it as a newsletter (the Email module's `email.post_newsletter` job). */
  email: boolean;
  audience: Audience;
  /** Social channels to announce it on (the Social module's `social.from_post` job). */
  channelIds: string[];
};

export const scheduleKey = (postId: string) => `post:${postId}`;

async function findPost(id: string) {
  const db = await getDb();
  const [p] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!p) throw new PlatformError(404, "not_found", "This post no longer exists.");
  return p;
}

/** First free slug for `wanted` (adds -2, -3… on collisions; avoids reserved blog routes). */
export async function uniqueSlug(wanted: string, excludeId?: string): Promise<string> {
  const base = slugify(wanted) || "untitled";
  const db = await getDb();
  const rows = await db
    .select({ slug: posts.slug })
    .from(posts)
    .where(and(or(eq(posts.slug, base), like(posts.slug, `${base}-%`)), excludeId ? ne(posts.id, excludeId) : undefined));
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base) && !RESERVED_SLUGS.has(base)) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
}

export type PostFields = {
  title: string;
  excerpt: string;
  html: string;
  tag: string | null;
  cover: string | null;
  slug: string;
  /** When true the slug is derived from the title (until the user edits it). */
  autoSlug: boolean;
  featured: boolean;
  authorName: string;
  /** Only for published posts: move the publish date. */
  publishedAt?: Date | null;
};

function cleanFields(input: PostFields) {
  return {
    title: input.title.replace(/\s+/g, " ").trim().slice(0, 300),
    excerpt: input.excerpt.trim().slice(0, 600),
    html: sanitizePostHtml(input.html),
    tag: input.tag?.trim().slice(0, 40) || null,
    cover: normalizeCover(input.cover),
    featured: input.featured,
    authorName: input.authorName.trim().slice(0, 80) || null,
  };
}

/** Creates a draft from the editor's first save. */
export async function createPost(input: PostFields): Promise<{ id: string; slug: string }> {
  const db = await getDb();
  const fields = cleanFields(input);
  const slug = await uniqueSlug(input.autoSlug ? fields.title || "untitled" : input.slug || fields.title);
  const [row] = await db
    .insert(posts)
    .values({ ...fields, slug, status: "draft" })
    .returning({ id: posts.id, slug: posts.slug });
  return row;
}

/** Autosave: writes every editable field. Returns the final (unique) slug. */
export async function updatePost(id: string, input: PostFields): Promise<{ slug: string; updatedAt: Date }> {
  const db = await getDb();
  const current = await findPost(id);
  const fields = cleanFields(input);
  // Live posts keep their URL unless the user changes it on purpose.
  const auto = input.autoSlug && current.status === "draft";
  const wanted = auto ? fields.title || "untitled" : input.slug || current.slug;
  const slug = slugify(wanted) === current.slug ? current.slug : await uniqueSlug(wanted, id);
  const patch: Partial<typeof posts.$inferInsert> = { ...fields, slug };
  if (current.status === "published" && input.publishedAt) patch.publishedAt = input.publishedAt;
  const [row] = await db.update(posts).set(patch).where(eq(posts.id, id)).returning({ slug: posts.slug, updatedAt: posts.updatedAt });
  return row;
}

async function activeChannelIds(ids: string[]): Promise<string[]> {
  if (!ids.length) return [];
  const db = await getDb();
  const rows = await db
    .select({ id: channels.id })
    .from(channels)
    .where(and(inArray(channels.id, ids), eq(channels.status, "active")));
  return rows.map((r) => r.id);
}

async function wasEmailed(post: { id: string; newsletterCampaignId: string | null }): Promise<boolean> {
  if (post.newsletterCampaignId) return true;
  const db = await getDb();
  const [c] = await db.select({ id: campaigns.id }).from(campaigns).where(eq(campaigns.postId, post.id)).limit(1);
  return Boolean(c);
}

/** Enqueues the newsletter and social follow-ups for a post that just went out. */
async function enqueueFollowUps(postId: string, opts: DeliveryOptions): Promise<{ email: boolean; channels: number }> {
  const channelIds = await activeChannelIds(opts.channelIds);
  if (opts.email) {
    await enqueue("email.post_newsletter", { postId, audience: opts.audience }, { dedupeKey: `post-newsletter:${postId}` });
  }
  if (channelIds.length) await enqueue("social.from_post", { postId, channelIds });
  return { email: opts.email, channels: channelIds.length };
}

function validateDelivery(post: { title: string; status: string }, opts: DeliveryOptions, emailed: boolean) {
  if (!post.title.trim()) throw new PlatformError(422, "validation_error", "Add a title before publishing.");
  if (!opts.publish && !opts.email) throw new PlatformError(422, "validation_error", "Choose to publish, email, or both.");
  if (opts.publish && post.status === "published") throw new PlatformError(409, "conflict", "This post is already published.");
  if (opts.email && emailed) throw new PlatformError(409, "conflict", "This post was already sent as a newsletter.");
}

/** Publishes (and/or emails) a post right now. Returns the new published-post count. */
export async function publishNow(id: string, opts: DeliveryOptions, actor: string): Promise<{ publishedCount: number; slug: string; channels: number }> {
  const db = await getDb();
  const post = await findPost(id);
  validateDelivery(post, opts, await wasEmailed(post));
  await cancelJobs(scheduleKey(id));
  if (opts.publish) {
    await db.update(posts).set({ status: "published", publishedAt: new Date(), scheduledAt: null }).where(eq(posts.id, id));
  } else if (post.status === "scheduled") {
    await db.update(posts).set({ status: "draft", scheduledAt: null }).where(eq(posts.id, id));
  }
  const follow = await enqueueFollowUps(id, opts);
  await logActivity({
    module: "site",
    actor,
    text: opts.publish ? `Published **${post.title}**` : `Sent **${post.title}** as a newsletter`,
    meta: { postId: id, event: opts.publish ? "published" : "emailed", email: opts.email, channels: follow.channels },
  });
  const [row] = await db.select({ n: count() }).from(posts).where(eq(posts.status, "published"));
  return { publishedCount: row?.n ?? 0, slug: post.slug, channels: follow.channels };
}

/** Schedules publishing (and/or the newsletter) for `at`. Rescheduling replaces the pending job. */
export async function schedulePublish(id: string, at: Date, opts: DeliveryOptions, actor: string, whenLabel: string): Promise<void> {
  const db = await getDb();
  const post = await findPost(id);
  validateDelivery(post, opts, await wasEmailed(post));
  if (at.getTime() < Date.now() + 60_000) throw new PlatformError(422, "validation_error", "Pick a time at least a minute from now.");
  if (at.getTime() > Date.now() + 2 * 365 * 86_400_000) throw new PlatformError(422, "validation_error", "Pick a time within the next two years.");
  const channelIds = await activeChannelIds(opts.channelIds);
  await cancelJobs(scheduleKey(id));
  await enqueue(
    "site.publish_scheduled",
    { postId: id, publish: opts.publish, email: opts.email, audience: opts.audience, channelIds },
    { runAt: at, dedupeKey: scheduleKey(id) },
  );
  if (opts.publish) await db.update(posts).set({ status: "scheduled", scheduledAt: at }).where(eq(posts.id, id));
  await logActivity({
    module: "site",
    actor,
    text: `Scheduled **${post.title}** for ${whenLabel}`,
    meta: { postId: id, event: "scheduled", at: at.toISOString() },
  });
}

/** Back to draft (cancels the pending publish job). */
export async function unschedule(id: string, actor: string): Promise<void> {
  const db = await getDb();
  const post = await findPost(id);
  await cancelJobs(scheduleKey(id));
  if (post.status === "scheduled") await db.update(posts).set({ status: "draft", scheduledAt: null }).where(eq(posts.id, id));
  await logActivity({ module: "site", actor, text: `Unscheduled **${post.title || "Untitled"}**`, meta: { postId: id, event: "unscheduled" } });
}

/** Takes a published post off the site (it becomes a draft again). */
export async function unpublish(id: string, actor: string): Promise<void> {
  const db = await getDb();
  const post = await findPost(id);
  if (post.status !== "published") throw new PlatformError(409, "conflict", "This post isn't published.");
  await db.update(posts).set({ status: "draft", publishedAt: null }).where(eq(posts.id, id));
  await logActivity({ module: "site", actor, text: `Unpublished **${post.title || "Untitled"}**`, meta: { postId: id, event: "unpublished" } });
}

export async function duplicatePost(id: string): Promise<{ id: string }> {
  const db = await getDb();
  const p = await findPost(id);
  const title = p.title ? `${p.title} (copy)` : "";
  const [row] = await db
    .insert(posts)
    .values({
      title,
      slug: await uniqueSlug(title || "untitled"),
      excerpt: p.excerpt,
      html: p.html,
      cover: p.cover,
      tag: p.tag,
      status: "draft",
      featured: false,
      authorName: p.authorName,
    })
    .returning({ id: posts.id });
  return row;
}

export async function deletePost(id: string, actor: string): Promise<{ title: string }> {
  const db = await getDb();
  const post = await findPost(id);
  await cancelJobs(scheduleKey(id));
  await db.delete(posts).where(eq(posts.id, id));
  await logActivity({ module: "site", actor, text: `Deleted **${post.title || "Untitled"}**`, meta: { event: "deleted" } });
  return { title: post.title };
}

export async function setFeatured(id: string, featured: boolean): Promise<void> {
  const db = await getDb();
  await findPost(id);
  await db.update(posts).set({ featured }).where(eq(posts.id, id));
}

/** A cover preset for new feature images, stable per post. */
export function defaultCover(id: string): string {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return COVER_GRADIENTS[Math.abs(h) % COVER_GRADIENTS.length];
}

/**
 * Job `site.publish_scheduled { postId, publish?, email, audience?, channelIds }`: publishes a
 * scheduled post (if it is still scheduled) and enqueues the same follow-ups as "right now".
 */
export async function runScheduledPublish(payload: Record<string, unknown>): Promise<void> {
  const postId = typeof payload.postId === "string" ? payload.postId : "";
  if (!postId) throw new Error("site.publish_scheduled: missing postId");
  const db = await getDb();
  const [post] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1);
  if (!post) return; // deleted since it was scheduled
  const publish = payload.publish !== false;
  const opts: DeliveryOptions = {
    publish,
    email: payload.email === true,
    audience: (["all", "customers", "engaged"] as const).find((a) => a === payload.audience) ?? "all",
    channelIds: Array.isArray(payload.channelIds) ? payload.channelIds.filter((x): x is string => typeof x === "string") : [],
  };
  if (publish) {
    if (post.status !== "scheduled") return; // unscheduled or published by hand in the meantime
    await db.update(posts).set({ status: "published", publishedAt: new Date(), scheduledAt: null }).where(eq(posts.id, postId));
  }
  if (opts.email && (await wasEmailed(post))) opts.email = false;
  const follow = await enqueueFollowUps(postId, opts);
  await logActivity({
    module: "site",
    text: publish ? `Published **${post.title}** (scheduled)` : `Sent **${post.title}** as a newsletter (scheduled)`,
    meta: { postId, event: publish ? "published" : "emailed", email: opts.email, channels: follow.channels, scheduled: true },
  });
}
