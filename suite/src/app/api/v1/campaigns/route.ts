import { apiRoute, json, methodNotAllowed, pageQuery, paginated, readQuery } from "@/server/platform/api";
import { campaignListSchema, listCampaigns } from "@/server/platform/data";

const ALLOWED = ["GET"];

const query = campaignListSchema.extend(pageQuery);

/** GET /api/v1/campaigns — campaigns with delivery, open, click and unsubscribe stats. */
export const GET = apiRoute(async ({ url }) => {
  const { limit, offset, ...filter } = readQuery(url, query);
  const { data, total } = await listCampaigns(filter, { limit, offset });
  return json(paginated(data, total, { limit, offset }));
});

export const POST = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
