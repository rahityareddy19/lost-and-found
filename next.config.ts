import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";
const isProduction = process.env.NODE_ENV === "production";

/** Two years: browsers remember to use HTTPS only for this long. */
const HSTS_MAX_AGE_SECONDS = 63_072_000;

/**
 * Request bodies matched by `src/proxy.ts` (all of `/api`) are buffered up to
 * this size. It must cover the largest upload: MAX_IMAGES_PER_REPORT (5) x
 * MAX_UPLOAD_BYTES (5 MB) from `src/lib/constants.ts`, plus multipart framing.
 */
const PROXY_MAX_BODY_SIZE = "26mb";

/**
 * Content Security Policy for every page.
 *
 * Why no per-request script nonce: with `cacheComponents` the static shell of
 * each route is prerendered at build time and served from cache, so there is
 * no per-request render in which Next.js could inject a fresh nonce. Inline
 * framework bootstrap scripts are therefore allowed via 'unsafe-inline';
 * every other source is locked to this origin. 'unsafe-eval' is needed only
 * by React's development tooling.
 */
function buildContentSecurityPolicy(): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ];
  return directives.join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: buildContentSecurityPolicy() },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The app never uses the camera, microphone or geolocation APIs.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: `max-age=${HSTS_MAX_AGE_SECONDS}; includeSubDomains`,
        },
      ]
    : []),
];

/**
 * User uploads are served from `/uploads`. They are images only, but a
 * sandboxing CSP and nosniff guarantee that even a disguised file can never
 * run script or be rendered as HTML in this origin.
 */
const uploadHeaders = [
  { key: "Content-Security-Policy", value: "default-src 'none'; img-src 'self'; sandbox" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    unoptimized: true,
  },
  outputFileTracingIncludes: {
    "/*": ["./prisma/template.db"],
  },
  experimental: {
    proxyClientMaxBodySize: PROXY_MAX_BODY_SIZE,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    // Later entries override earlier ones for the same header key.
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/uploads/:path*", headers: uploadHeaders },
    ];
  },
};

export default nextConfig;
