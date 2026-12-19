import { actorOf, apiRoute, json, methodNotAllowed, readJson } from "@/server/platform/api";
import { scheduleSocialPost, socialPostSchema } from "@/server/platform/data";

const ALLOWED = ["POST"];

/** POST /api/v1/social-posts — schedule a post on a channel (published by the job queue at `scheduledAt`). */
export const POST = apiRoute(async ({ request, auth }) => {
  const input = await readJson(request, socialPostSchema);
  return json({ data: await scheduleSocialPost(input, actorOf(auth, "api")) }, 201);
});

export const GET = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
