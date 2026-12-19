import type { Metadata } from "next";
import { SiteAudit } from "@/components/app-pages/seo/SiteAudit";
import { requireUser } from "@/server/auth";
import { getAuditPage } from "@/server/seo/queries";

export const instant = false;

export const metadata: Metadata = {
  title: "Site audit · MRKT",
};

/** SITE_SPEC 7.11 — SEO site audit (OpenSEO). `?audit=<id>` opens an older audit from the history menu. */
export default async function SeoAuditPage({ searchParams }: PageProps<"/app/seo/audit">) {
  await requireUser();
  const sp = await searchParams;
  const id = typeof sp.audit === "string" && /^[0-9a-f-]{36}$/i.test(sp.audit) ? sp.audit : undefined;
  const data = await getAuditPage(id);
  return <SiteAudit {...data} />;
}
