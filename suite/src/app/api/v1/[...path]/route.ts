import { apiError } from "@/server/platform/api";

/** Unknown /api/v1/* paths answer with a JSON 404 instead of the HTML not-found page. */
async function notFound(request: Request) {
  const path = new URL(request.url).pathname;
  return apiError(404, "not_found", `There is no endpoint at ${request.method} ${path}. GET /api/v1 lists the endpoints.`);
}

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
