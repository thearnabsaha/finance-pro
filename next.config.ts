import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build id baked into the client bundle; /api/version returns the live one so open tabs/PWAs notice a new deploy.
  env: { NEXT_PUBLIC_BUILD_ID: (process.env.VERCEL_GIT_COMMIT_SHA ?? "dev").slice(0, 7) },
  cacheComponents: false,
  // OAuth discovery for MCP clients (RFC 9728 / RFC 8414), including the path-suffixed forms clients try first.
  async rewrites() {
    return [
      { source: "/.well-known/oauth-protected-resource", destination: "/api/oauth/metadata/protected-resource" },
      { source: "/.well-known/oauth-protected-resource/:path*", destination: "/api/oauth/metadata/protected-resource" },
      { source: "/.well-known/oauth-authorization-server", destination: "/api/oauth/metadata/authorization-server" },
      { source: "/.well-known/oauth-authorization-server/:path*", destination: "/api/oauth/metadata/authorization-server" },
    ];
  },
  async headers() {
    return [
      { source: "/oauth/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "Content-Security-Policy", value: "frame-ancestors 'none'" }, { key: "Referrer-Policy", value: "same-origin" }, { key: "Cache-Control", value: "no-store" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
      { source: "/splash/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
    ];
  },
  partialPrefetching: false,
  // Client router cache: tabs you just visited / prefetched re-open instantly instead of re-rendering on
  // the server. Any save, Refresh or refresh_data clears it (revalidatePath / router.refresh).
  experimental: { staleTimes: { dynamic: 60, static: 300 } },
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
