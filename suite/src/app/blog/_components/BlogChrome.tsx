import Link from "next/link";
import { RssSimple } from "@phosphor-icons/react/dist/ssr";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import type { BlogSite } from "@/server/site/blog";

/** Public blog header: the workspace name and a Subscribe button (MailCheap header on paper). */
export function BlogHeader({ site }: { site: BlogSite }) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-site/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[72rem] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/blog" className="rounded-md font-display text-[1.3rem] leading-none font-[520] tracking-[-0.02em] outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {site.name}
        </Link>
        <nav aria-label="Blog" className="flex items-center gap-1">
          <Link href="/blog" className={cn(buttonClasses("ghost", "sm"), "max-sm:hidden")}>
            Posts
          </Link>
          <a href="/blog/rss.xml" className={cn(buttonClasses("ghost", "sm"), "max-sm:hidden")}>
            <RssSimple />
            RSS
          </a>
          <a href="#subscribe" className={cn(buttonClasses("primary", "sm"), "ml-1")}>
            Subscribe
          </a>
        </nav>
      </div>
    </header>
  );
}

export function BlogFooter({ site, year }: { site: BlogSite; year: number }) {
  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto flex max-w-[72rem] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-10 text-[13px] text-muted-foreground sm:px-6 lg:px-8">
        <span>
          © {year} {site.name}
        </span>
        <a href="/blog/rss.xml" className="hover:text-foreground">
          RSS feed
        </a>
        <Link href="/" className="ml-auto hover:text-foreground">
          Published with MRKT
        </Link>
      </div>
    </footer>
  );
}

/** The MRKT analytics tracker (served by the Analytics module at /t.js). Not used on previews. */
export function TrackingScript({ siteId }: { siteId: string }) {
  return <script defer src="/t.js" data-site={siteId} data-allow-localhost="" />;
}
