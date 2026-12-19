import Link from "next/link";
import { cn } from "@/lib/cn";
import { dateLabel } from "@/lib/datetime";
import { Avatar } from "@/components/ui/parts";
import { coverStyle } from "@/components/app-pages/site/post-meta";
import type { BlogPostSummary } from "@/server/site/blog";

const FALLBACK = "linear-gradient(135deg,#f5f5f5,#ebebeb)";

export function Cover({ cover, className, priority }: { cover: string | null; className?: string; priority?: boolean }) {
  const style = coverStyle(cover);
  const isImage = Boolean(cover && !cover.includes("gradient("));
  if (isImage && cover) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={cover} alt="" loading={priority ? "eager" : "lazy"} className={cn("w-full bg-muted object-cover shadow-border", className)} />
    );
  }
  return <div aria-hidden className={cn("w-full shadow-border", className)} style={style ?? { backgroundImage: FALLBACK }} />;
}

export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("font-mono text-[11px] tracking-wider text-muted-foreground uppercase", className)}>{children}</p>;
}

/** Grid card: cover, tag, title, excerpt, date. */
export function PostCard({ post, tz }: { post: BlogPostSummary; tz: string }) {
  return (
    <article className="group relative flex flex-col">
      <Cover cover={post.cover} className="aspect-[16/10] rounded-xl transition-shadow duration-200 group-hover:shadow-border-hover" />
      <Eyebrow className="mt-5">{post.tag ?? "Post"}</Eyebrow>
      <h3 className="mt-2 font-display text-[1.5rem] leading-[1.15] font-[460] tracking-[-0.02em] text-balance">
        <Link href={`/blog/${post.slug}`} className="outline-none after:absolute after:inset-0 focus-visible:underline">
          {post.title}
        </Link>
      </h3>
      {post.excerpt && <p className="mt-2 line-clamp-3 text-[15px] leading-6 text-muted-foreground">{post.excerpt}</p>}
      <p className="mt-4 text-[13px] text-muted-foreground tabular-nums">
        <time dateTime={post.publishedAt.toISOString()}>{dateLabel(post.publishedAt, tz)}</time> · {post.readMinutes} min read
      </p>
    </article>
  );
}

/** The front page's lead story. */
export function FeaturedPost({ post, tz }: { post: BlogPostSummary; tz: string }) {
  return (
    <article className="group relative grid items-center gap-8 lg:grid-cols-[1.3fr_1fr] lg:gap-12">
      <Cover cover={post.cover} priority className="aspect-[16/10] rounded-2xl transition-shadow duration-200 group-hover:shadow-border-hover" />
      <div>
        <Eyebrow>
          Featured{post.tag ? ` · ${post.tag}` : ""}
        </Eyebrow>
        <h2 className="mt-3 font-display text-[2.25rem] leading-[1.06] font-[440] tracking-[-0.025em] sm:text-5xl">
          <Link href={`/blog/${post.slug}`} className="outline-none after:absolute after:inset-0 focus-visible:underline">
            {post.title}
          </Link>
        </h2>
        {post.excerpt && <p className="mt-4 text-lg leading-8 text-muted-foreground">{post.excerpt}</p>}
        <Byline post={post} tz={tz} className="mt-6" />
      </div>
    </article>
  );
}

export function Byline({ post, tz, className }: { post: BlogPostSummary; tz: string; className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-muted-foreground", className)}>
      {post.authorName && (
        <>
          <Avatar name={post.authorName} size={26} />
          <span className="font-medium text-foreground">{post.authorName}</span>
          <span aria-hidden>·</span>
        </>
      )}
      <time dateTime={post.publishedAt.toISOString()} className="tabular-nums">
        {dateLabel(post.publishedAt, tz)}
      </time>
      <span aria-hidden>·</span>
      <span>{post.readMinutes} min read</span>
    </p>
  );
}
