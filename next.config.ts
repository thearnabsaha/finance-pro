import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build id baked into the client bundle; /api/version returns the live one so open tabs/PWAs notice a new deploy.
  env: { NEXT_PUBLIC_BUILD_ID: (process.env.VERCEL_GIT_COMMIT_SHA ?? "dev").slice(0, 7) },
  cacheComponents: false,
  async headers() {
    return [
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
