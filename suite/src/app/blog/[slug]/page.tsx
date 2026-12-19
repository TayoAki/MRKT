import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { blogSite, morePosts, publishedPost } from "@/server/site/blog";
import { Article, SignupSection } from "../_components/Article";
import { TrackingScript } from "../_components/BlogChrome";

export const instant = false;

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [post, site] = await Promise.all([publishedPost(slug), blogSite()]);
  if (!post) return { title: `Not found · ${site.name}` };
  const description = post.excerpt || `A post from ${site.name}.`;
  return {
    title: `${post.title} · ${site.name}`,
    description,
    alternates: { canonical: `/blog/${post.slug}`, types: { "application/rss+xml": [{ url: "/blog/rss.xml", title: `${site.name} blog` }] } },
    openGraph: {
      type: "article",
      title: post.title,
      description,
      siteName: site.name,
      url: `/blog/${post.slug}`,
      publishedTime: post.publishedAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: post.authorName ? [post.authorName] : undefined,
      tags: post.tag ? [post.tag] : undefined,
      images: post.cover && /^https?:\/\//.test(post.cover) ? [{ url: post.cover }] : undefined,
    },
    twitter: { card: post.cover && /^https?:\/\//.test(post.cover) ? "summary_large_image" : "summary", title: post.title, description },
  };
}

/** A published post. Drafts, scheduled and unknown slugs 404. */
export default async function BlogPostPage({ params, searchParams }: PageProps<"/blog/[slug]">) {
  await connection();
  const { slug } = await params;
  const post = await publishedPost(slug);
  if (!post) notFound();
  const [site, more, sp] = await Promise.all([blogSite(), morePosts(post.id), searchParams]);
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]);
  const path = `/blog/${post.slug}`;
  return (
    <>
      <Article post={post} site={site} more={more} path={path} />
      <SignupSection site={site} path={path} done={one("subscribed") === "1"} error={one("subscribe_error") ?? null} />
      <TrackingScript siteId={site.trackingSiteId} />
    </>
  );
}
