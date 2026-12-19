import { HomeOverview } from "@/components/app-pages/home/HomeOverview";
import { ActivityPanel, CampaignsPanel, PipelinePanel, TodayPanel, TopPagesPanel } from "@/components/app-pages/home/HomePanels";
import { HOME_RANGES, type HomeRange } from "@/components/app-pages/home/types";
import { requireUser } from "@/server/auth";
import { getHomeData } from "@/server/home/queries";
import { getSettings } from "@/server/settings";

export const instant = false;

/** Home: cross-module overview from live data (SITE_SPEC 7.1). `?range=7|30|90` sets the period. */
export default async function HomePage({ searchParams }: PageProps<"/app">) {
  const user = await requireUser();
  const sp = await searchParams;
  const asked = Number(Array.isArray(sp.range) ? sp.range[0] : sp.range);
  const range: HomeRange = HOME_RANGES.includes(asked as HomeRange) ? (asked as HomeRange) : 30;
  const settings = await getSettings();
  const tz = settings.timezone;
  const data = await getHomeData({ range, tz, userName: user.name, workspaceName: settings.workspaceName });

  return (
    <div className="px-6 pb-8">
      <HomeOverview data={data} aside={<TodayPanel today={data.today} tz={tz} />} />
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <PipelinePanel pipeline={data.pipeline} />
        <CampaignsPanel campaigns={data.campaigns} />
        <TopPagesPanel pages={data.topPages} range={data.range} />
      </div>
      <ActivityPanel activity={data.activity} tz={tz} now={data.today.now} />
    </div>
  );
}
