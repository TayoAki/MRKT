import { actorOf, apiRoute, json, readJson, methodNotAllowed } from "@/server/platform/api";
import { contactUpdateSchema, deleteContact, getContact, updateContact } from "@/server/platform/data";

const ALLOWED = ["GET", "PATCH", "DELETE"];

type Params = { id: string };

/** GET /api/v1/contacts/{id or email} — one contact with deals, notes and timeline. */
export const GET = apiRoute<Params>(async ({ params }) => {
  return json({ data: await getContact(decodeURIComponent(params.id)) });
});

/** PATCH /api/v1/contacts/{id or email} — update fields (stage changes start matching automations). */
export const PATCH = apiRoute<Params>(async ({ request, params, auth }) => {
  const patch = await readJson(request, contactUpdateSchema);
  return json({ data: await updateContact(decodeURIComponent(params.id), patch, actorOf(auth, "api")) });
});

/** DELETE /api/v1/contacts/{id or email} */
export const DELETE = apiRoute<Params>(async ({ params, auth }) => {
  return json({ data: await deleteContact(decodeURIComponent(params.id), actorOf(auth, "api")) });
});

export const POST = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
