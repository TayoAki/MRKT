import type { Metadata } from "next";
import { SiteAudit } from "@/components/app-pages/seo/SiteAudit";

export const metadata: Metadata = {
  title: "Site audit · MRKT",
};

/** SITE_SPEC 7.11 — SEO site audit (OpenSEO). */
export default function SeoAuditPage() {
  return <SiteAudit />;
}
