import type { Metadata } from "next";
import { PostsList } from "@/components/app-pages/site/PostsList";
import { requireUser } from "@/server/auth";
import { listPosts, parsePostFilters } from "@/server/site/queries";

export const instant = false;

export const metadata: Metadata = { title: "Posts · MRKT" };

/** SITE_SPEC 7.7 — website posts list with Ghost's large collapsing title. Filters live in the URL. */
export default async function SitePostsPage({ searchParams }: PageProps<"/app/site">) {
  await requireUser();
  const { filters, limit } = parsePostFilters(await searchParams);
  const data = await listPosts(filters, limit);
  return <PostsList data={data} />;
}
