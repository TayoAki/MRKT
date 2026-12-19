import type { Metadata } from "next";
import { headers } from "next/headers";
import { PageHead } from "@/components/app/Panel";
import { ApiKeysSection } from "@/components/app-pages/settings/ApiKeysSection";
import { DemoDataSection } from "@/components/app-pages/settings/DemoDataSection";
import { EmailSection } from "@/components/app-pages/settings/EmailSection";
import { IntegrationsSection } from "@/components/app-pages/settings/IntegrationsSection";
import { SettingsNav } from "@/components/app-pages/settings/SettingsNav";
import { TeamSection } from "@/components/app-pages/settings/TeamSection";
import { TrackingSection } from "@/components/app-pages/settings/TrackingSection";
import { WorkspaceSection } from "@/components/app-pages/settings/WorkspaceSection";
import { dateLabel } from "@/lib/datetime";
import { requireUser } from "@/server/auth";
import { getSettingsPageData } from "@/server/platform/queries";
import { appUrl } from "@/server/settings";

export const instant = false;

export const metadata: Metadata = { title: "Settings · MRKT" };

/** Public base URL: MRKT_APP_URL when set, otherwise the address this request came in on. */
async function baseUrl(): Promise<string> {
  if (process.env.MRKT_APP_URL) return appUrl();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return appUrl();
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Settings: workspace, email delivery, tracking, integrations, team, API keys, demo data. */
export default async function SettingsPage() {
  const user = await requireUser();
  const data = await getSettingsPageData(user);
  const base = await baseUrl();
  const tz = data.workspace.timezone;
  const now = new Date();
  const snippet = `<script defer src="${base}/t.js" data-site="${data.tracking.siteId}"></script>`;

  const sections = [
    { id: "workspace", label: "Workspace" },
    { id: "email", label: "Email sending" },
    { id: "tracking", label: "Tracking" },
    { id: "integrations", label: "Integrations" },
    { id: "team", label: "Team" },
    { id: "api-keys", label: "API keys" },
    ...(data.demo ? [{ id: "demo-data", label: "Demo data" }] : []),
  ];

  return (
    <div className="px-6 pb-8">
      <PageHead title="Settings" description={`Workspace details, email delivery, tracking, integrations, your team and API access for ${data.workspace.workspaceName}.`} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[176px_minmax(0,1fr)]">
        <div className="hidden lg:block">
          <SettingsNav items={sections} />
        </div>
        <div className="grid max-w-[920px] min-w-0 grid-cols-[minmax(0,1fr)] gap-4 [&>section]:scroll-mt-6">
          <section id="workspace">
            <WorkspaceSection initial={data.workspace} timeZones={data.timeZones} now={now} canManage={data.me.canManage} />
          </section>
          <section id="email">
            <EmailSection mode={data.email.mode} smtpHost={data.email.smtpHost} myEmail={data.me.email} />
          </section>
          <section id="tracking">
            <TrackingSection snippet={snippet} siteId={data.tracking.siteId} appUrlFromEnv={data.tracking.appUrlFromEnv} baseUrl={base} />
          </section>
          <section id="integrations">
            <IntegrationsSection dataforseo={data.dataforseo} ai={data.ai} canManage={data.me.canManage} />
          </section>
          <section id="team">
            <TeamSection
              team={data.team.map((m) => ({ ...m, createdLabel: dateLabel(m.createdAt, tz) }))}
              me={{ id: data.me.id, role: data.me.role, canManage: data.me.canManage }}
            />
          </section>
          <section id="api-keys">
            <ApiKeysSection
              keys={data.apiKeys.map((k) => ({ ...k, createdLabel: dateLabel(k.createdAt, tz) }))}
              canManage={data.me.canManage}
              baseUrl={base}
            />
          </section>
          {data.demo && (
            <section id="demo-data">
              <DemoDataSection counts={data.demo} canManage={data.me.canManage} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
