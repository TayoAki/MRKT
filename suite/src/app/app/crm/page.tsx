import { PeopleScreen } from "@/components/app-pages/crm/PeopleScreen";
import { parseListParams } from "@/components/app-pages/crm/model";
import { requireUser } from "@/server/auth";
import { countPeople, getPersonDetail, listCompanies, listOwners, listPeople, listTags } from "@/server/crm/queries";

export const instant = false;

/** CRM people: Twenty record table + record side panel (SITE_SPEC 7.2). */
export default async function PeoplePage({ searchParams }: PageProps<"/app/crm">) {
  await requireUser();
  const sp = await searchParams;
  const params = parseListParams(sp);
  const personId = typeof sp.person === "string" && /^[\w-]{1,64}$/.test(sp.person) ? sp.person : null;
  const isNew = sp.new !== undefined;

  const [list, detail, companies, owners, tags, workspaceTotal] = await Promise.all([
    listPeople(params),
    personId ? getPersonDetail(personId) : Promise.resolve(null),
    listCompanies(),
    listOwners(),
    listTags(),
    countPeople(),
  ]);

  return (
    <PeopleScreen
      data={{
        params: { ...params, page: list.page },
        personId: detail ? personId : null,
        isNew,
        list: { rows: list.rows, total: list.total, stats: list.stats },
        detail,
        companies,
        owners,
        tags,
        workspaceTotal,
      }}
    />
  );
}
