import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import type { BlogPost, BlogPostSummary, BlogSite } from "@/server/site/blog";
import { blogBody } from "@/server/site/render";
import { Byline, Cover, Eyebrow, PostCard } from "./PostCards";
import { SignupForm } from "./SignupForm";

/** Bottom-of-page newsletter panel (Umami panel on paper). `id="subscribe"` is the header button's target. */
export function SignupSection({ site, path, done, error }: { site: BlogSite; path: string; done?: boolean; error?: string | null }) {
  return (
    <section id="subscribe" className="mx-auto max-w-[72rem] scroll-mt-20 px-4 pb-20 sm:px-6 lg:px-8">
      <div className="relative rounded-[28px] bg-panel px-6 py-12 text-center sm:px-12 sm:py-16">
        <Eyebrow>{site.newsletterName}</Eyebrow>
        <h2 className="mx-auto mt-3 max-w-xl font-display text-[2rem] leading-[1.08] font-[440] tracking-[-0.02em] sm:text-[2.6rem]">
          Get new posts in your inbox
        </h2>
        <p className="mx-auto mt-3 max-w-md text-[15px] leading-6 text-ink-2">
          Writing from {site.name}, delivered when it’s published. No spam, unsubscribe any time.
        </p>
        <SignupForm path={path} initialDone={done} initialError={error} className="mt-8" />
      </div>
    </section>
  );
}

/** Inline signup form where the writer put a Signup card. */
function InlineSignup({ site, path }: { site: BlogSite; path: string }) {
  return (
    <div className="not-prose relative my-10 rounded-[22px] bg-[#fee9f6] px-6 py-9 text-center">
      <p className="font-display text-[1.6rem] leading-tight font-[460] tracking-[-0.02em] text-foreground">Sign up for {site.newsletterName}</p>
      <p className="mt-1 text-[15px] text-ink-2">New posts in your inbox. No spam, unsubscribe any time.</p>
      <SignupForm path={path} tone="tint" className="mt-5" />
    </div>
  );
}

/** A post page: header, cover, body and "More posts". Used by /blog/[slug] and the draft preview. */
export function Article({ post, site, more, path }: { post: BlogPost; site: BlogSite; more: BlogPostSummary[]; path: string }) {
  const segments = blogBody(post.html);
  return (
    <>
      <article className="mx-auto max-w-[72rem] px-4 pt-10 pb-16 sm:px-6 lg:px-8 lg:pt-14">
        <div className="mx-auto max-w-[44rem]">
          <Link href="/blog" className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft size={14} />
            All posts
          </Link>
          {post.tag && <Eyebrow className="mt-8">{post.tag}</Eyebrow>}
          <h1 className="mt-3 font-display text-[2.4rem] leading-[1.05] font-[460] tracking-[-0.03em] text-balance sm:text-[3.4rem]">{post.title}</h1>
          {post.excerpt && <p className="mt-5 text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-8">{post.excerpt}</p>}
          <Byline post={post} tz={site.timezone} className="mt-7" />
        </div>
        {/* Gradient covers decorate the index cards; the article shows only real images. */}
        {post.cover && !post.cover.includes("gradient(") && (
          <Cover cover={post.cover} priority className="mx-auto mt-10 aspect-[16/8] max-w-[60rem] rounded-3xl" />
        )}
        <div className="blog-prose mx-auto mt-12 max-w-[44rem]">
          {segments.map((s, i) =>
            s.type === "signup" ? <InlineSignup key={i} site={site} path={path} /> : <div key={i} className="blog-flow" dangerouslySetInnerHTML={{ __html: s.html }} />,
          )}
        </div>
      </article>

      {more.length > 0 && (
        <section aria-labelledby="more-posts" className="mx-auto max-w-[72rem] px-4 pb-20 sm:px-6 lg:px-8">
          <div className="border-t border-border/60 pt-12">
            <h2 id="more-posts" className="font-display text-[1.75rem] leading-tight font-[460] tracking-[-0.02em]">
              More posts
            </h2>
            <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((p) => (
                <PostCard key={p.id} post={p} tz={site.timezone} />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
