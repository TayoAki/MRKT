import { apiRoute, json, methodNotAllowed } from "@/server/platform/api";
import { getCampaignReport } from "@/server/platform/data";

const ALLOWED = ["GET"];

/** GET /api/v1/campaigns/{id} — one campaign's report: stats, top links, body preview. */
export const GET = apiRoute<{ id: string }>(async ({ params }) => json({ data: await getCampaignReport(params.id) }));

export const POST = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
