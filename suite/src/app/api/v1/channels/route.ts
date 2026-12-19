import { apiRoute, json, methodNotAllowed } from "@/server/platform/api";
import { listChannels } from "@/server/platform/data";

const ALLOWED = ["GET"];

/** GET /api/v1/channels — connected social channels (ids for POST /api/v1/social-posts). */
export const GET = apiRoute(async () => json({ data: await listChannels() }));

export const POST = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
