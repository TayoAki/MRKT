import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { blogIndex, blogSite } from "@/server/site/blog";
import { TrackingScript } from "./_components/BlogChrome";
import { SignupSection } from "./_components/Article";
import { Eyebrow, FeaturedPost, PostCard } from "./_components/PostCards";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const site = await blogSite();
  const description = `Writing from ${site.name}. Get new posts by email with ${site.newsletterName}.`;
  return {
    title: `Blog · ${site.name}`,
    description,
    alternates: { types: { "application/rss+xml": [{ url: "/blog/rss.xml", title: `${site.name} blog` }] } },
    openGraph: { type: "website", title: `${site.name} blog`, description, siteName: site.name },
  };
}

/** Public blog front page: the featured post, then a grid of published posts (12 per page). */
export default async function BlogIndexPage({ searchParams }: PageProps<"/blog">) {
  await connection();
  const sp = await searchParams;
  const page = Math.min(1000, Math.max(1, Math.floor(Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1)));
  const [site, data] = await Promise.all([blogSite(), blogIndex(page)]);
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k][0] : sp[k]);

  return (
    <>
      <main className="mx-auto max-w-[72rem] px-4 pt-12 pb-20 sm:px-6 lg:px-8 lg:pt-16">
        <header className="max-w-2xl">
          <Eyebrow>The blog</Eyebrow>
          <h1 className="mt-3 font-display text-[2.5rem] leading-[1.04] font-[420] tracking-[-0.02em] sm:text-5xl">{site.name}</h1>
          <p className="mt-4 text-lg leading-8 text-muted-foreground">
            Notes, guides and news from the team. Get every post by email with {site.newsletterName}.
          </p>
        </header>

        {data.total === 0 ? (
          <div className="mt-14 rounded-3xl bg-card p-8 shadow-border">
            <p className="font-display text-[1.5rem] font-[460]">Nothing published yet</p>
            <p className="mt-1 text-[15px] text-muted-foreground">The first post is on its way. Subscribe below to get it when it’s out.</p>
          </div>
        ) : (
          <>
            {data.featured && (
              <div className="mt-14">
                <FeaturedPost post={data.featured} tz={site.timezone} />
              </div>
            )}
            {data.posts.length > 0 && (
              <div className={data.featured ? "mt-16 border-t border-border/60 pt-14" : "mt-14"}>
                <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
                  {data.posts.map((p) => (
                    <PostCard key={p.id} post={p} tz={site.timezone} />
                  ))}
                </div>
              </div>
            )}
            {data.pages > 1 && (
              <nav aria-label="Pages" className="mt-16 flex items-center justify-between text-[14px]">
                {page > 1 ? (
                  <Link href={page === 2 ? "/blog" : `/blog?page=${page - 1}`} className="inline-flex items-center gap-1.5 font-medium hover:underline">
                    <ArrowLeft size={14} />
                    Newer posts
                  </Link>
                ) : (
                  <span />
                )}
                <span className="text-muted-foreground tabular-nums">
                  Page {page} of {data.pages}
                </span>
                {page < data.pages ? (
                  <Link href={`/blog?page=${page + 1}`} className="inline-flex items-center gap-1.5 font-medium hover:underline">
                    Older posts
                    <ArrowRight size={14} />
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </>
        )}
      </main>
      <SignupSection site={site} path="/blog" done={one("subscribed") === "1"} error={one("subscribe_error") ?? null} />
      <TrackingScript siteId={site.trackingSiteId} />
    </>
  );
}
