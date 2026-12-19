import "server-only";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { channels, socialPosts } from "@/db/schema";
import { canPublishTo, NETWORKS, type ChannelView, type Network, type PostView } from "@/components/app-pages/social/config";

/* Social read model: channels and posts shaped for the calendar (credentials stay here). */

export type ChannelRow = typeof channels.$inferSelect;
export type SocialPostRow = typeof socialPosts.$inferSelect;

const AVATAR_COLORS = ["#1b232c", "#3e63dd", "#30a46c", "#d6409f", "#12a594", "#f76a15", "#8e4ec6", "#00749e"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function initialsOf(name: string): string {
  const words = name
    .replace(/^@/, "")
    .split(/[\s._-]+/)
    .filter(Boolean);
  const first = words[0]?.[0] ?? "?";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

/** True when the channel has stored credentials for a network MRKT can publish to. */
export function isConnected(c: Pick<ChannelRow, "network" | "credentials">): boolean {
  return canPublishTo(c.network as Network) && !!c.credentials && Object.keys(c.credentials).length > 0;
}

/** Character limit for a channel (Mastodon stores its instance's limit at connect time). */
export function channelLimit(c: Pick<ChannelRow, "network" | "credentials">): number {
  const base = NETWORKS[c.network as Network]?.limit ?? 500;
  if (c.network === "mastodon") {
    const max = Number(c.credentials?.maxChars);
    if (Number.isFinite(max) && max >= 100) return max;
  }
  return base;
}

export function toChannelView(c: ChannelRow): ChannelView {
  const connected = isConnected(c);
  return {
    id: c.id,
    name: c.name,
    network: c.network as Network,
    handle: c.handle,
    group: c.group,
    status: c.status === "disabled" ? "disabled" : c.status === "needs_reconnect" || !connected ? "reconnect" : "ok",
    connected,
    initials: initialsOf(c.name),
    color: AVATAR_COLORS[hash(c.group ?? c.name) % AVATAR_COLORS.length],
    limit: channelLimit(c),
  };
}

export function toPostView(p: SocialPostRow): PostView {
  return {
    id: p.id,
    channelId: p.channelId,
    groupId: p.groupId,
    text: p.text,
    scheduledAt: p.scheduledAt,
    state: p.state,
    tag: p.tag,
    method: p.method,
    publishedAt: p.publishedAt,
    externalUrl: p.externalUrl,
    error: p.error,
    repeat: p.repeat,
    postId: p.postId,
  };
}

export async function listChannels(): Promise<ChannelView[]> {
  const db = await getDb();
  const rows = await db.select().from(channels).orderBy(asc(channels.createdAt), sql`rowid`);
  return rows.map(toChannelView);
}

/** Posts scheduled in [from, to). */
export async function listPosts(range: { from: Date; to: Date }): Promise<PostView[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(socialPosts)
    .where(and(gte(socialPosts.scheduledAt, range.from), lt(socialPosts.scheduledAt, range.to)))
    .orderBy(asc(socialPosts.scheduledAt));
  return rows.map(toPostView);
}

export async function getChannel(id: string): Promise<ChannelRow | null> {
  const db = await getDb();
  const [row] = await db.select().from(channels).where(eq(channels.id, id)).limit(1);
  return row ?? null;
}

export async function getSocialPost(id: string): Promise<SocialPostRow | null> {
  const db = await getDb();
  const [row] = await db.select().from(socialPosts).where(eq(socialPosts.id, id)).limit(1);
  return row ?? null;
}
