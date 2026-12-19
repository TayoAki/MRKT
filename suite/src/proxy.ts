import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth gate: sends visitors without a session cookie to /login before rendering
 * any /app page. The real check (session lookup) happens in the app layout via requireUser().
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has("mrkt_session")) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/app"],
};
