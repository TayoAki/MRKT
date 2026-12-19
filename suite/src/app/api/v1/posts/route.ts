import { actorOf, apiRoute, json, pageQuery, paginated, readJson, readQuery, methodNotAllowed } from "@/server/platform/api";
import { createPostDraft, listPosts, postDraftSchema, postListSchema } from "@/server/platform/data";

const ALLOWED = ["GET", "POST"];

const query = postListSchema.extend(pageQuery);

/** GET /api/v1/posts — website posts (newest first, without bodies). */
export const GET = apiRoute(async ({ url }) => {
  const { limit, offset, ...filter } = readQuery(url, query);
  const { data, total } = await listPosts(filter, { limit, offset });
  return json(paginated(data, total, { limit, offset }));
});

/** POST /api/v1/posts — create a draft post (never publishes). */
export const POST = apiRoute(async ({ request, auth }) => {
  const input = await readJson(request, postDraftSchema);
  return json({ data: await createPostDraft(input, actorOf(auth, "api")) }, 201);
});

export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
