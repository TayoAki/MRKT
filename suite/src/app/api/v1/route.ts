import { getSettings } from "@/server/settings";
import { apiRoute, json, methodNotAllowed } from "@/server/platform/api";

const ALLOWED = ["GET"];

/** GET /api/v1 — checks the API key and lists the endpoints. */
export const GET = apiRoute(async ({ auth }) => {
  const settings = await getSettings();
  return json({
    data: {
      workspace: settings.workspaceName,
      key: auth.keyName,
      endpoints: [
        "GET    /api/v1/contacts?q&stage&tag&companyId&limit&offset",
        "POST   /api/v1/contacts",
        "GET    /api/v1/contacts/{id or email}",
        "PATCH  /api/v1/contacts/{id or email}",
        "DELETE /api/v1/contacts/{id or email}",
        "GET    /api/v1/companies?q&limit&offset",
        "GET    /api/v1/deals?stage&companyId&contactId&limit&offset",
        "POST   /api/v1/deals",
        "GET    /api/v1/deals/{id}",
        "PATCH  /api/v1/deals/{id}",
        "GET    /api/v1/campaigns?status&limit&offset",
        "GET    /api/v1/campaigns/{id}",
        "GET    /api/v1/posts?status&tag&q&limit&offset",
        "POST   /api/v1/posts",
        "GET    /api/v1/channels",
        "POST   /api/v1/social-posts",
        "POST   /api/v1/events",
        "GET    /api/v1/analytics/summary?days=30 (1, 7, 30, 90, 180, 365) or ?period=0month",
        "GET    /api/v1/keywords?q&tracked&saved&limit&offset",
      ],
    },
  });
});

export const POST = methodNotAllowed(ALLOWED);
export const PUT = methodNotAllowed(ALLOWED);
export const PATCH = methodNotAllowed(ALLOWED);
export const DELETE = methodNotAllowed(ALLOWED);
