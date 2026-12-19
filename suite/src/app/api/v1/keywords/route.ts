import { z } from "zod";
import { apiRoute, boolQuery, json, methodNotAllowed, pageQuery, paginated, readQuery } from "@/server/platform/api";
import { listKeywords } from "@/server/platform/data";

const ALLOWED = ["GET"];

const query = z.object({
  q: z.string().trim().max(120).optional(),
  tracked: boolQuery.optional(),
  saved: boolQuery.optional(),
  ...pageQuery,
});

/** GET /api/v1/keywords — SEO keywords (highest volume first) with tracked positions. */
export const GET = apiRoute(async ({ url }) => {
  const { limit, offset, ...filter } = readQuery(url, query);
  const { data, total } = await listKeywords(filter, { limit, offset });
  return json(paginated(data, total, { limit, offset }));
});

export const POST = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
