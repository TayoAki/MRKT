import "server-only";
import { and, count, desc, eq, ne } from "drizzle-orm";
import { cache } from "react";
import { getDb } from "@/db";
import { posts } from "@/db/schema";
import { appUrl, getSettings } from "@/server/settings";
import { readMinutes } from "./sanitize";

/** Read side of the public blog. Only published posts ever leave these functions (except `getPreviewPost`). */

export type BlogSite = { name: string; newsletterName: string; domain: string; timezone: string; trackingSiteId: string };

export type BlogPostSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover: string | null;
  tag: string | null;
  authorName: string | null;
  featured: boolean;
  publishedAt: Date;
  readMinutes: number;
};

export type BlogPost = BlogPostSummary & { html: string; status: "draft" | "scheduled" | "published"; updatedAt: Date };

/** Workspace details the blog shows (deduplicated per request). */
export const blogSite = cache(async (): Promise<BlogSite> => {
  const s = await getSettings();
  return { name: s.workspaceName, newsletterName: s.newsletterName, domain: s.siteDomain, timezone: s.timezone, trackingSiteId: s.trackingSiteId };
});

/** Public base URL for absolute links (feeds, Open Graph): MRKT_APP_URL when set, else the request's origin. */
export function blogBase(requestOrigin?: string | null): string {
  if (process.env.MRKT_APP_URL || process.env.NEXT_PUBLIC_APP_URL || !requestOrigin) return appUrl();
  return requestOrigin.replace(/\/$/, "");
}

type Row = typeof posts.$inferSelect;

function summary(p: Row): BlogPostSummary {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title || "Untitled",
    excerpt: p.excerpt,
    cover: p.cover,
    tag: p.tag,
    authorName: p.authorName,
    featured: p.featured,
    publishedAt: p.publishedAt ?? p.updatedAt,
    readMinutes: readMinutes(p.html),
  };
}

export const BLOG_PAGE_SIZE = 12;

/**
 * The blog front page: the newest featured post (first page only) and a page of the rest,
 * newest first.
 */
export async function blogIndex(page: number): Promise<{ featured: BlogPostSummary | null; posts: BlogPostSummary[]; total: number; pages: number }> {
  const db = await getDb();
  const published = eq(posts.status, "published");
  const [featuredRow] = await db
    .select()
    .from(posts)
    .where(and(published, eq(posts.featured, true)))
    .orderBy(desc(posts.publishedAt))
    .limit(1);
  const others = featuredRow ? and(published, ne(posts.id, featuredRow.id)) : published;
  const [[total], rows] = await Promise.all([
    db.select({ n: count() }).from(posts).where(others),
    db
      .select()
      .from(posts)
      .where(others)
      .orderBy(desc(posts.publishedAt))
      .limit(BLOG_PAGE_SIZE)
      .offset((page - 1) * BLOG_PAGE_SIZE),
  ]);
  const n = total?.n ?? 0;
  return {
    featured: page === 1 && featuredRow ? summary(featuredRow) : null,
    posts: rows.map(summary),
    total: n + (featuredRow ? 1 : 0),
    pages: Math.max(1, Math.ceil(n / BLOG_PAGE_SIZE)),
  };
}

/** A published post by slug, or null (drafts and scheduled posts 404). */
export const publishedPost = cache(async (slug: string): Promise<BlogPost | null> => {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const db = await getDb();
  const [p] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.slug, slug), eq(posts.status, "published")))
    .limit(1);
  return p ? { ...summary(p), html: p.html, status: p.status, updatedAt: p.updatedAt } : null;
});

/** Any post by id, for the signed-in preview route. */
export async function previewPost(id: string): Promise<BlogPost | null> {
  const db = await getDb();
  const [p] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  return p ? { ...summary(p), html: p.html, status: p.status, updatedAt: p.updatedAt } : null;
}

/** The latest published posts other than `excludeId`. */
export async function morePosts(excludeId: string, limit = 3): Promise<BlogPostSummary[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(posts)
    .where(and(eq(posts.status, "published"), ne(posts.id, excludeId)))
    .orderBy(desc(posts.publishedAt))
    .limit(limit);
  return rows.map(summary);
}

/** Newest published posts with their bodies, for the RSS feed. */
export async function feedPosts(limit = 30): Promise<BlogPost[]> {
  const db = await getDb();
  const rows = await db.select().from(posts).where(eq(posts.status, "published")).orderBy(desc(posts.publishedAt)).limit(limit);
  return rows.map((p) => ({ ...summary(p), html: p.html, status: p.status, updatedAt: p.updatedAt }));
}
