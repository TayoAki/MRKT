"use client";

import { AnalyticsProvider } from "./analytics-state";
import type { DashState } from "./config";
import { ControlsBar } from "./ControlsBar";
import { Dashboard } from "./Dashboard";
import { InstallDialog } from "./InstallDialog";
import type { DashboardData, SiteInfo } from "./types";

/** Analytics overview (SITE_SPEC 7.9). State is URL-driven and data server-computed; see analytics-state.tsx. */
export function AnalyticsScreen({ state, data, site }: { state: DashState; data: DashboardData; site: SiteInfo }) {
  return (
    <AnalyticsProvider state={state} data={data} site={site}>
      <div className="px-6 pb-8">
        <ControlsBar />
        <Dashboard />
      </div>
      <InstallDialog />
    </AnalyticsProvider>
  );
}
