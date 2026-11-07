import { json, originFrom, preflight, protectedResourceMetadata } from "@/lib/oauth";

/** RFC 9728. Served at /.well-known/oauth-protected-resource[/api/mcp] via a rewrite in next.config.ts. */
export function GET(req: Request) {
  return json(protectedResourceMetadata(originFrom(req.headers)), 200, { "cache-control": "public, max-age=300" });
}
export const OPTIONS = preflight;
