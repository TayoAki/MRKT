import { PipelineScreen } from "@/components/app-pages/crm/PipelineScreen";
import { requireUser } from "@/server/auth";
import { listCompanies, listDeals, listOwners } from "@/server/crm/queries";

export const instant = false;

/** CRM pipeline: Twenty kanban backed by the `deals` table (SITE_SPEC 7.3). */
export default async function PipelinePage({ searchParams }: PageProps<"/app/crm/pipeline">) {
  await requireUser();
  const sp = await searchParams;
  const dealId = typeof sp.deal === "string" && /^[\w-]{1,64}$/.test(sp.deal) ? sp.deal : null;
  const [deals, companies, owners] = await Promise.all([listDeals(), listCompanies(), listOwners()]);
  return <PipelineScreen data={{ deals, companies, owners, dealId, isNew: sp.new !== undefined }} />;
}
