import Link from "next/link";

/** 404 inside the blog (unknown, draft or unpublished slugs). */
export default function BlogNotFound() {
  return (
    <main className="mx-auto max-w-[72rem] px-4 pt-20 pb-28 sm:px-6 lg:px-8">
      <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">404</p>
      <h1 className="mt-3 font-display text-[2.5rem] leading-[1.04] font-[420] tracking-[-0.02em] sm:text-5xl">This post isn’t here</h1>
      <p className="mt-4 max-w-xl text-lg leading-8 text-muted-foreground">It may have been unpublished or moved. The latest posts are on the blog’s front page.</p>
      <Link href="/blog" className="mt-8 inline-flex h-11 items-center rounded-lg bg-primary px-5 text-[15px] font-medium text-primary-foreground hover:bg-primary/80">
        Go to the blog
      </Link>
    </main>
  );
}
