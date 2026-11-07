import { authorizationServerMetadata, json, originFrom, preflight } from "@/lib/oauth";

/** RFC 8414. Served at /.well-known/oauth-authorization-server via a rewrite in next.config.ts. */
export function GET(req: Request) {
  return json(authorizationServerMetadata(originFrom(req.headers)), 200, { "cache-control": "public, max-age=300" });
}
export const OPTIONS = preflight;
