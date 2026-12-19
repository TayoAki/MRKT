import { actorOf, apiRoute, json, pageQuery, paginated, readJson, readQuery, methodNotAllowed } from "@/server/platform/api";
import { contactCreateSchema, contactListSchema, createContact, listContacts } from "@/server/platform/data";

const ALLOWED = ["GET", "POST"];

const query = contactListSchema.extend(pageQuery);

/** GET /api/v1/contacts — list contacts (newest first). */
export const GET = apiRoute(async ({ url }) => {
  const { limit, offset, ...filter } = readQuery(url, query);
  const { data, total } = await listContacts(filter, { limit, offset });
  return json(paginated(data, total, { limit, offset }));
});

/** POST /api/v1/contacts — create a contact. 409 when the email already exists. */
export const POST = apiRoute(async ({ request, auth }) => {
  const input = await readJson(request, contactCreateSchema);
  const contact = await createContact(input, actorOf(auth, "api"));
  return json({ data: contact }, 201);
});

export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
