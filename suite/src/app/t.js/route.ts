import { TRACKER_JS } from "@/server/analytics/tracker";

/** The cookie-free analytics tracker (see src/server/analytics/tracker.ts). Cached for an hour. */
export function GET() {
  return new Response(TRACKER_JS, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
