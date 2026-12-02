import type { NextConfig } from "next";

// The sample-data preview (app/preview/page.preview.tsx) is a route only in development or when
// SAMPLE_PREVIEW=1 is set for a build (the browser suite does this). A production build without
// it does not contain the route or its sample values at all.
const samplePreview =
  process.env.NODE_ENV !== "production" || process.env.SAMPLE_PREVIEW === "1";

// Content security policy, sent as a header (#14; what it allows and why is recorded in
// docs/wiki/stack-and-hosting.md, "Hardening as built").
// - Inline <script> elements need 'unsafe-inline'. Next.js puts each page's data in inline
//   scripts, and so do the theme and widget-arrangement scripts that run before first paint.
//   A nonce would remove the need, but Next.js can add nonces only to fully dynamic pages, and
//   this app uses partial prerendering (cacheComponents), whose prerendered shells carry no
//   nonce. Hashes cannot cover the per-request data scripts either.
// - Inline event handler attributes (onclick=, onerror=) are refused outright by
//   script-src-attr 'none': React never writes them, so an injected one is never legitimate.
// - Styles need 'unsafe-inline' for React's style attributes and Next.js's inline styles.
// - Pictures are publishers' own images, loaded by the reader's browser from whichever https
//   host the publisher names, so img-src allows any https origin and nothing over plain http.
// - Everything not listed falls back to default-src 'none'.
// - Trusted Types (require-trusted-types-for 'script') was tried on 2026-11-28 and broke the
//   event page's streamed metadata, the not-found page and the theme switch: Next.js and React
//   write to DOM sinks without a policy. Not used.
const isDev = process.env.NODE_ENV !== "production";
const contentSecurityPolicy = [
  "default-src 'none'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
].join("; ");

// Nothing on the site needs a camera, location or the like; none of it may be asked for.
const permissionsPolicy = [
  "accelerometer=()",
  "browsing-topics=()",
  "camera=()",
  "display-capture=()",
  "geolocation=()",
  "gyroscope=()",
  "magnetometer=()",
  "microphone=()",
  "midi=()",
  "payment=()",
  "usb=()",
].join(", ");

const nextConfig: NextConfig = {
  // Old addresses keep working (#23): the Feed went in #19, and the incident log's views became
  // the menu's places (its themes, Everything, My services). Each lands on its new place.
  async redirects() {
    const tab = (value: string, destination: string) => [
      { source: "/", has: [{ type: "query" as const, key: "tab", value }], destination, permanent: false },
      { source: "/feed", has: [{ type: "query" as const, key: "tab", value }], destination, permanent: false },
    ];
    return [
      ...tab("breaches", "/t/breaches"),
      ...tab("ransomware", "/t/ransomware"),
      ...tab("under-attack", "/t/being-exploited"),
      ...tab("update-now", "/t/update-now"),
      ...tab("research", "/t/research"),
      ...tab("trending", "/everything?sort=trending"),
      { source: "/", has: [{ type: "query", key: "watching", value: "1" }], destination: "/my-services", permanent: false },
      { source: "/", has: [{ type: "query", key: "view", value: "vulnerabilities" }], destination: "/t/update-now", permanent: false },
      { source: "/", has: [{ type: "query", key: "view", value: "research" }], destination: "/t/research", permanent: false },
      { source: "/", has: [{ type: "query", key: "company", value: "(?<company>.+)" }], destination: "/everything?company=:company", permanent: false },
      { source: "/feed", destination: "/everything", permanent: false },
      // The profile entry led here before accounts (#24) gave it a page of its own.
      { source: "/account", destination: "/sign-in", permanent: false },
      { source: "/preview/feed", destination: "/preview", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          // No page or picture request tells a publisher which page the reader came from.
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // HTTPS only, for two years, on this host and every subdomain (Vercel sends a
          // shorter rule of its own on custom domains; this one replaces it). Not "preload":
          // joining browsers' preload list is the owner's decision (README).
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Older browsers that ignore frame-ancestors.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: permissionsPolicy },
        ],
      },
    ];
  },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  pageExtensions: samplePreview
    ? ["preview.tsx", "tsx", "ts", "jsx", "js"]
    : ["tsx", "ts", "jsx", "js"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
