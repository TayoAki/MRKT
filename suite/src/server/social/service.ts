import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { channels, jobs, posts, socialPosts } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { cancelJobs, enqueue } from "@/server/jobs/queue";
import { appUrl, getSettings } from "@/server/settings";
import { canPublishTo, NETWORKS, textLength, type Network, type Repeat } from "@/components/app-pages/social/config";
import { addDays, fromWall, toWall, wallDate } from "@/components/app-pages/social/dates";
import { publishTo, SocialError } from "./networks";
import { channelLimit, getChannel, getSocialPost, isConnected } from "./queries";

/* Social publishing: job scheduling, the social.publish and social.from_post handlers. */

export const publishKey = (socialPostId: string) => `social:${socialPostId}`;

/** (Re)schedules the publish job for a queued post. */
export async function schedulePublish(socialPostId: string, at: Date): Promise<void> {
  await cancelJobs(publishKey(socialPostId));
  await enqueue("social.publish", { socialPostId }, { runAt: at, dedupeKey: publishKey(socialPostId) });
}

export async function unschedulePublish(socialPostId: string): Promise<void> {
  await cancelJobs(publishKey(socialPostId));
}

/** Matches MAX_ATTEMPTS in src/server/jobs/queue.ts. */
const MAX_ATTEMPTS = 3;

async function currentAttempt(socialPostId: string): Promise<number> {
  const db = await getDb();
  const [job] = await db
    .select({ attempts: jobs.attempts })
    .from(jobs)
    .where(and(eq(jobs.dedupeKey, publishKey(socialPostId)), eq(jobs.status, "running")))
    .limit(1);
  return job?.attempts ?? 1;
}

/** Same wall-clock time one or more intervals later (the first one after `after`), in the workspace time zone. */
export function nextOccurrence(at: Date, repeat: Repeat, tz: string, after = new Date()): Date {
  const base = toWall(at, tz);
  for (let k = 1; k <= 1000; k++) {
    let wall: Date;
    if (repeat === "day") wall = addDays(base, k);
    else if (repeat === "week") wall = addDays(base, 7 * k);
    else {
      const y = base.getUTCFullYear();
      const m = base.getUTCMonth() + k;
      const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      wall = wallDate(y, m, Math.min(base.getUTCDate(), lastDay), base.getUTCHours(), base.getUTCMinutes());
    }
    const real = fromWall(wall, tz);
    if (real.getTime() > after.getTime()) return real;
  }
  return new Date(after.getTime() + 86_400_000);
}

async function fail(socialPostId: string, message: string): Promise<void> {
  const db = await getDb();
  await db.update(socialPosts).set({ state: "error", error: message }).where(eq(socialPosts.id, socialPostId));
}

/** Handler for `social.publish { socialPostId }`. Throws only for errors worth retrying. */
export async function publishSocialPost(socialPostId: string): Promise<void> {
  const db = await getDb();
  const post = await getSocialPost(socialPostId);
  if (!post || post.state !== "queue") return; // deleted, unscheduled or already done

  // Rescheduled to later while this job was due: make sure a job exists for the new time and stop.
  if (post.scheduledAt.getTime() > Date.now() + 30_000) {
    await enqueue("social.publish", { socialPostId }, { runAt: post.scheduledAt, dedupeKey: publishKey(socialPostId) });
    return;
  }

  const channel = await getChannel(post.channelId);
  if (!channel) return fail(socialPostId, "The channel was removed.");
  const network = channel.network as Network;
  const label = NETWORKS[network]?.label ?? network;
  if (channel.status === "disabled") return fail(socialPostId, `${channel.name} (${label}) is disabled. Enable the channel, then reschedule this post.`);
  if (!isConnected(channel)) {
    return fail(
      socialPostId,
      !canPublishTo(network)
        ? `Publishing to ${label} needs an API app, which isn't configured in this install.`
        : `${channel.name} (${label}) isn't connected. Reconnect the channel, then reschedule this post.`,
    );
  }
  if (channel.status === "needs_reconnect") return fail(socialPostId, `${channel.name} (${label}) needs reconnecting. Reconnect it, then reschedule this post.`);

  const limit = channelLimit(channel);
  const length = textLength(post.text, network);
  if (length > limit) return fail(socialPostId, `The post is ${length} characters; ${label} allows ${limit}. Shorten it and reschedule.`);

  try {
    const result = await publishTo({
      network,
      credentials: channel.credentials ?? {},
      channelName: channel.name,
      post: { id: post.id, text: post.text, scheduledAt: post.scheduledAt, tag: post.tag },
    });
    const publishedAt = new Date();
    await db
      .update(socialPosts)
      .set({ state: "published", publishedAt, externalUrl: result.externalUrl, error: null, repeat: null })
      .where(eq(socialPosts.id, socialPostId));
    const flat = post.text.replace(/\s+/g, " ").trim();
    const snippet = flat.length > 60 ? `${flat.slice(0, 57).trimEnd()}…` : flat;
    await logActivity({
      module: "social",
      actor: "MRKT",
      text: `Published to **${channel.name}** on ${label}: “${snippet.replace(/\*\*/g, "")}”`,
      meta: { socialPostId, channelId: channel.id, url: result.externalUrl },
      at: publishedAt,
    });
    if (post.repeat) {
      const { timezone } = await getSettings();
      const at = nextOccurrence(post.scheduledAt, post.repeat, timezone, publishedAt);
      const [next] = await db
        .insert(socialPosts)
        .values({
          channelId: post.channelId,
          groupId: post.groupId ? `${post.groupId.split(":")[0]}:${at.getTime()}` : null,
          text: post.text,
          scheduledAt: at,
          state: "queue",
          tag: post.tag,
          method: post.method,
          repeat: post.repeat,
          postId: post.postId,
        })
        .returning({ id: socialPosts.id });
      if (next) await schedulePublish(next.id, at);
    }
  } catch (err) {
    if (!(err instanceof SocialError)) throw err;
    if (err.kind === "auth") {
      await db.update(channels).set({ status: "needs_reconnect" }).where(eq(channels.id, channel.id));
      await fail(socialPostId, `${err.message} Reconnect ${channel.name} and reschedule this post.`);
      await logActivity({ module: "social", actor: "MRKT", text: `**${channel.name}** on ${label} needs reconnecting: ${err.message}`, meta: { channelId: channel.id } });
      return;
    }
    if (err.kind === "invalid") return fail(socialPostId, err.message);
    // Transient: let the queue retry; give up with a readable error on the last attempt.
    if ((await currentAttempt(socialPostId)) >= MAX_ATTEMPTS) {
      await fail(socialPostId, `${err.message} Gave up after ${MAX_ATTEMPTS} tries; reschedule to try again.`);
      return;
    }
    await db.update(socialPosts).set({ error: `Retrying: ${err.message}` }).where(eq(socialPosts.id, socialPostId));
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* social.from_post                                                    */
/* ------------------------------------------------------------------ */

function clip(s: string, max: number, network: Network): string {
  if (textLength(s, network) <= max) return s;
  if (max <= 1) return "";
  const chars = [...s];
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (textLength(chars.slice(0, mid).join("").trimEnd() + "…", network) <= max) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? chars.slice(0, lo).join("").trimEnd() + "…" : "";
}

/** "Title\n\nExcerpt\n\nlink", trimmed to fit `limit` (the link always survives). */
export function announcementText(input: { title: string; excerpt: string; link: string }, network: Network, limit: number): string {
  const title = input.title.trim();
  const excerpt = input.excerpt.trim().replace(/\s+/g, " ");
  const link = input.link;
  const join = (...parts: string[]) => parts.filter(Boolean).join("\n\n");
  const full = join(title, excerpt, link);
  if (textLength(full, network) <= limit) return full;
  const room = limit - textLength(join(title, link), network) - 2;
  if (excerpt && room > 20) {
    const short = clip(excerpt, room, network);
    if (short) return join(title, short, link);
  }
  if (textLength(join(title, link), network) <= limit) return join(title, link);
  return join(clip(title, limit - textLength(link, network) - 2, network), link);
}

/** Handler for `social.from_post { postId, channelIds }` (sent by the Website publish flow). */
export async function socialFromPost(payload: { postId: string; channelIds: string[] }): Promise<void> {
  const db = await getDb();
  const [post] = await db.select().from(posts).where(eq(posts.id, payload.postId)).limit(1);
  if (!post) return;
  const link = `${appUrl()}/blog/${post.slug}`;
  const groupId = crypto.randomUUID();
  const now = new Date();
  const created: Array<{ id: string; channel: string }> = [];

  for (const channelId of [...new Set(payload.channelIds)]) {
    const channel = await getChannel(channelId);
    if (!channel || channel.status === "disabled") continue;
    // Idempotent on retry: one announcement per website post and channel.
    const [existing] = await db
      .select({ id: socialPosts.id })
      .from(socialPosts)
      .where(and(eq(socialPosts.postId, post.id), eq(socialPosts.channelId, channelId), eq(socialPosts.method, "auto")))
      .limit(1);
    if (existing) continue;
    const network = channel.network as Network;
    const text = announcementText({ title: post.title || "New post", excerpt: post.excerpt, link }, network, channelLimit(channel));
    const [row] = await db
      .insert(socialPosts)
      .values({ channelId, groupId, text, scheduledAt: now, state: "queue", tag: "Blog", method: "auto", postId: post.id })
      .returning({ id: socialPosts.id });
    if (!row) continue;
    await schedulePublish(row.id, now);
    created.push({ id: row.id, channel: channel.name });
  }

  if (created.length) {
    await logActivity({
      module: "social",
      actor: "MRKT",
      text: `Queued ${created.length === 1 ? "a social post" : `${created.length} social posts`} for **${post.title || post.slug}** (${created.map((c) => c.channel).join(", ")})`,
      meta: { postId: post.id, socialPostIds: created.map((c) => c.id) },
    });
  }
}
