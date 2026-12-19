import { actorOf, apiRoute, json, methodNotAllowed, readJson } from "@/server/platform/api";
import { eventSchema, recordEvent } from "@/server/platform/data";

const ALLOWED = ["POST"];

/** POST /api/v1/events — record a custom analytics event (server-side tracking). */
export const POST = apiRoute(async ({ request, auth }) => {
  const input = await readJson(request, eventSchema);
  return json({ data: await recordEvent(input, actorOf(auth, "api")) }, 201);
});

export const GET = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
