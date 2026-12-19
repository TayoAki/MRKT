import type { Metadata } from "next";
import { CampaignsTable } from "@/components/app-pages/email/CampaignsTable";
import { EmailOverview } from "@/components/app-pages/email/EmailOverview";
import { requireUser } from "@/server/auth";
import { getCampaignReport, getEmailOverview, listCampaigns } from "@/server/email/queries";
import { ensureCampaignJobs } from "@/server/email/send";

export const metadata: Metadata = { title: "Campaigns · MRKT" };
export const instant = false;

/** SITE_SPEC 7.4 — email overview + campaigns table. `?report=<id>` opens a campaign's report. */
export default async function EmailPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const sp = await searchParams;
  const reportId = typeof sp.report === "string" ? sp.report : null;
  await ensureCampaignJobs();
  const [overview, campaigns, report] = await Promise.all([
    getEmailOverview(),
    listCampaigns(),
    reportId && /^[0-9a-f-]{36}$/i.test(reportId) ? getCampaignReport(reportId) : Promise.resolve(null),
  ]);
  return (
    <div className="px-6 pb-8">
      <EmailOverview data={overview} />
      <CampaignsTable campaigns={campaigns} report={report} />
    </div>
  );
}
