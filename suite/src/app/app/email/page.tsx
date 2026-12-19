import type { Metadata } from "next";
import { CampaignsTable } from "@/components/app-pages/email/CampaignsTable";
import { EmailOverview } from "@/components/app-pages/email/EmailOverview";

export const metadata: Metadata = { title: "Campaigns · MRKT" };

/** SITE_SPEC 7.4 — email overview + campaigns table. */
export default function EmailPage() {
  return (
    <div className="px-6 pb-8">
      <EmailOverview />
      <CampaignsTable />
    </div>
  );
}
