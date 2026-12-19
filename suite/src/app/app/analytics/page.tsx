import type { Metadata } from "next";
import { headers } from "next/headers";
import { AnalyticsScreen } from "@/components/app-pages/analytics/AnalyticsScreen";
import { paramsFromRecord, parseState } from "@/components/app-pages/analytics/config";
import type { SiteInfo } from "@/components/app-pages/analytics/types";
import { requireUser } from "@/server/auth";
import { getDashboard } from "@/server/analytics/queries";
import { getSettings } from "@/server/settings";

export const instant = false;

export const metadata: Metadata = { title: "Analytics · MRKT" };

/** Public base URL for the tracking snippet: MRKT_APP_URL when set, else the host serving this request. */
async function publicBaseUrl(): Promise<string> {
  const env = process.env.MRKT_APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  if (env) return env.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

/** Web analytics dashboard: Umami overview (SITE_SPEC 7.9), on the real `pageviews` table. */
export default async function AnalyticsPage({ searchParams }: PageProps<"/app/analytics">) {
  await requireUser();
  const state = parseState(paramsFromRecord(await searchParams));
  const [data, settings, base] = await Promise.all([getDashboard(state), getSettings(), publicBaseUrl()]);
  const site: SiteInfo = { domain: settings.siteDomain, siteId: settings.trackingSiteId, scriptUrl: `${base}/t.js` };
  return <AnalyticsScreen state={state} data={data} site={site} />;
}
