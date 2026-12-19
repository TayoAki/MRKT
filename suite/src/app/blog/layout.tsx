import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";
import { zonedParts } from "@/lib/datetime";
import { blogBase, blogSite } from "@/server/site/blog";
import { BlogFooter, BlogHeader } from "./_components/BlogChrome";
import "./blog.css";

/** Public blog: reads the workspace name and time zone for every request (posts can change at any time). */
export const instant = false;

/** Absolute Open Graph / canonical URLs: MRKT_APP_URL when set, else the host the blog was requested on. */
export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const local = Boolean(host?.startsWith("localhost") || host?.startsWith("127."));
  const proto = (h.get("x-forwarded-proto") ?? (local ? "http" : "https")).split(",")[0].trim() === "http" ? "http" : "https";
  const origin = host && /^[\w.:-]+$/.test(host) ? `${proto}://${host}` : null;
  return { metadataBase: new URL(blogBase(origin)) };
}

export default async function BlogLayout({ children }: LayoutProps<"/blog">) {
  await connection();
  const site = await blogSite();
  return (
    <div className="flex min-h-dvh flex-col bg-site text-foreground">
      <BlogHeader site={site} />
      <div className="flex-1">{children}</div>
      <BlogFooter site={site} year={zonedParts(new Date(), site.timezone).year} />
    </div>
  );
}
