import { NextResponse, type NextRequest } from "next/server";
import { CSRF_REJECTION_MESSAGE, isCsrfSafe, readCsrfRequestInfo } from "@/lib/csrf";

const HTTP_FORBIDDEN = 403;

/**
 * Next.js 16 Proxy (formerly Middleware). Rejects cross-site state-changing
 * API calls before they reach a route handler; authentication and
 * authorisation are still enforced inside each handler.
 */
export function proxy(request: NextRequest): NextResponse {
  if (!isCsrfSafe(readCsrfRequestInfo(request.method, request.headers))) {
    return NextResponse.json(
      { error: CSRF_REJECTION_MESSAGE },
      { status: HTTP_FORBIDDEN, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};
