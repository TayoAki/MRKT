import { actorOf, apiRoute, json, readJson, methodNotAllowed } from "@/server/platform/api";
import { dealUpdateSchema, getDeal, updateDeal } from "@/server/platform/data";

const ALLOWED = ["GET", "PATCH"];

type Params = { id: string };

/** GET /api/v1/deals/{id} */
export const GET = apiRoute<Params>(async ({ params }) => json({ data: await getDeal(params.id) }));

/** PATCH /api/v1/deals/{id} — update a deal; changing `stage` moves it to the end of that column. */
export const PATCH = apiRoute<Params>(async ({ request, params, auth }) => {
  const patch = await readJson(request, dealUpdateSchema);
  return json({ data: await updateDeal(params.id, patch, actorOf(auth, "api")) });
});

export const POST = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
