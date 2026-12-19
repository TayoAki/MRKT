import type { Metadata } from "next";
import { PostsList } from "@/components/app-pages/site/PostsList";

export const metadata: Metadata = { title: "Posts · MRKT" };

/** SITE_SPEC 7.7 — website posts list with Ghost's large collapsing title. */
export default function SitePostsPage() {
  return <PostsList />;
}
