/**
 * Cross-site request forgery (CSRF) defence for the JSON API.
 *
 * Session cookies are already `SameSite=Lax`; this adds the OWASP
 * "verify origin with standard headers" check as defence in depth, so a
 * state-changing request is only accepted when the browser says it came from
 * this site. The helpers are pure so they can be unit tested without Next.js.
 */

/** Methods that can change server state and therefore need an origin check. */
const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Value browsers send in `Origin` for opaque origins (sandboxed frames, file://). */
const OPAQUE_ORIGIN = "null";

export const CSRF_REJECTION_MESSAGE = "Cross-site request blocked.";

/** The request headers relevant to the origin check. */
export interface CsrfRequestInfo {
  method: string;
  origin: string | null;
  host: string | null;
  forwardedHost: string | null;
  secFetchSite: string | null;
}

/** Extracts `CsrfRequestInfo` from a method and header set. */
export function readCsrfRequestInfo(method: string, headers: Headers): CsrfRequestInfo {
  return {
    method,
    origin: headers.get("origin"),
    host: headers.get("host"),
    forwardedHost: headers.get("x-forwarded-host"),
    secFetchSite: headers.get("sec-fetch-site"),
  };
}

/** True for POST, PUT, PATCH and DELETE (case-insensitive). */
export function isStateChangingMethod(method: string): boolean {
  return STATE_CHANGING_METHODS.has(method.toUpperCase());
}

/**
 * Host the client addressed. Behind a reverse proxy (e.g. Vercel) the public
 * host arrives in `x-forwarded-host`; the first entry wins when chained.
 */
export function getRequestHost(
  info: Pick<CsrfRequestInfo, "host" | "forwardedHost">
): string | null {
  const forwarded = info.forwardedHost?.split(",")[0]?.trim();
  const host = forwarded || info.host?.trim();
  return host ? host.toLowerCase() : null;
}

/**
 * Compares an `Origin` header with the request host. Both are parsed with the
 * origin's scheme so default ports (`:443`, `:80`) normalise identically.
 */
export function isSameOrigin(origin: string, requestHost: string): boolean {
  if (origin === OPAQUE_ORIGIN) return false;
  try {
    const originUrl = new URL(origin);
    const hostUrl = new URL(`${originUrl.protocol}//${requestHost}`);
    return originUrl.host.toLowerCase() === hostUrl.host.toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Decides whether a request passes the CSRF check:
 * - safe methods (GET, HEAD, OPTIONS) always pass;
 * - with an `Origin` header, its host must equal the request host;
 * - without one, the request is refused only if `Sec-Fetch-Site` says it is
 *   cross-site (non-browser clients send neither header and are allowed,
 *   since they cannot carry a victim's cookies).
 */
export function isCsrfSafe(info: CsrfRequestInfo): boolean {
  if (!isStateChangingMethod(info.method)) return true;

  if (info.origin !== null) {
    const requestHost = getRequestHost(info);
    return requestHost !== null && isSameOrigin(info.origin, requestHost);
  }

  return info.secFetchSite?.trim().toLowerCase() !== "cross-site";
}
