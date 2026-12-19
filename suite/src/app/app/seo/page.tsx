import type { Metadata } from "next";
import { KeywordResearch } from "@/components/app-pages/seo/KeywordResearch";
import { requireUser } from "@/server/auth";
import { getKeywordsPage } from "@/server/seo/queries";

export const instant = false;

export const metadata: Metadata = {
  title: "Keyword research · MRKT",
};

/** SITE_SPEC 7.10 — SEO keyword research (OpenSEO). `?q=&loc=&lang=&match=&serp=` drive the search. */
export default async function SeoKeywordsPage({ searchParams }: PageProps<"/app/seo">) {
  await requireUser();
  const data = await getKeywordsPage(await searchParams);
  return <KeywordResearch {...data} />;
}
