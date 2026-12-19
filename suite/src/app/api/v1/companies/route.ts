import { apiRoute, json, methodNotAllowed, pageQuery, paginated, readQuery } from "@/server/platform/api";
import { companyListSchema, listCompanies } from "@/server/platform/data";

const ALLOWED = ["GET"];

const query = companyListSchema.extend(pageQuery);

/** GET /api/v1/companies — list companies (A–Z) with their contact counts. */
export const GET = apiRoute(async ({ url }) => {
  const { limit, offset, ...filter } = readQuery(url, query);
  const { data, total } = await listCompanies(filter, { limit, offset });
  return json(paginated(data, total, { limit, offset }));
});

export const POST = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
