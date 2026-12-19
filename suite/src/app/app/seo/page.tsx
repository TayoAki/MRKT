import type { Metadata } from "next";
import { KeywordResearch } from "@/components/app-pages/seo/KeywordResearch";

export const metadata: Metadata = {
  title: "Keyword research · MRKT",
};

/** SITE_SPEC 7.10 — SEO keyword research (OpenSEO). */
export default function SeoKeywordsPage() {
  return <KeywordResearch />;
}
