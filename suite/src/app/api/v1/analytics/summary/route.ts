import { z } from "zod";
import { apiRoute, json, methodNotAllowed, readQuery, validate } from "@/server/platform/api";
import { analyticsSummary, analyticsSummarySchema } from "@/server/platform/data";

const ALLOWED = ["GET"];

/** Query strings are strings: coerce `days`, then validate with the shared schema. */
const query = z.object({
  days: z.coerce.number().int().optional(),
  period: z.string().optional(),
});

/**
 * GET /api/v1/analytics/summary?days=30 (or ?period=0month): visitors, visits, views, bounce rate,
 * top pages and more, computed by the Analytics dashboard's own code.
 */
export const GET = apiRoute(async ({ url }) => {
  const input = validate(analyticsSummarySchema, readQuery(url, query), "query");
  return json({ data: await analyticsSummary(input) });
});

export const POST = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
