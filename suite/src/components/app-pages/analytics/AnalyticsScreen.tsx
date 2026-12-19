"use client";

import { AnalyticsProvider } from "./analytics-state";
import { ControlsBar } from "./ControlsBar";
import { Dashboard } from "./Dashboard";

/** Analytics overview (SITE_SPEC 7.9). State is URL-driven; see analytics-state.tsx. */
export function AnalyticsScreen() {
  return (
    <AnalyticsProvider>
      <div className="px-6 pb-8">
        <ControlsBar />
        <Dashboard />
      </div>
    </AnalyticsProvider>
  );
}
