import { HomeOverview } from "@/components/app-pages/home/HomeOverview";
import { ActivityPanel, CampaignsPanel, PipelinePanel, TodayPanel, TopPagesPanel } from "@/components/app-pages/home/HomePanels";

/** Home: cross-module overview (SITE_SPEC 7.1). */
export default function HomePage() {
  return (
    <div className="px-6 pb-8">
      <HomeOverview aside={<TodayPanel />} />
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <PipelinePanel />
        <CampaignsPanel />
        <TopPagesPanel />
      </div>
      <ActivityPanel />
    </div>
  );
}
