import { actorOf, apiRoute, json, pageQuery, paginated, readJson, readQuery, methodNotAllowed } from "@/server/platform/api";
import { createDeal, dealCreateSchema, dealListSchema, listDeals } from "@/server/platform/data";

const ALLOWED = ["GET", "POST"];

const query = dealListSchema.extend(pageQuery);

/** GET /api/v1/deals — list deals (recently updated first) with the open pipeline total. */
export const GET = apiRoute(async ({ url }) => {
  const { limit, offset, ...filter } = readQuery(url, query);
  const { data, total, openAmount } = await listDeals(filter, { limit, offset });
  return json({ ...paginated(data, total, { limit, offset }), summary: { openAmount } });
});

/** POST /api/v1/deals — create a deal (added at the end of its pipeline column). */
export const POST = apiRoute(async ({ request, auth }) => {
  const input = await readJson(request, dealCreateSchema);
  return json({ data: await createDeal(input, actorOf(auth, "api")) }, 201);
});

export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
