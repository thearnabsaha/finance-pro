import { authenticateClient, json, oauthEnabled, preflight, revokeToken } from "@/lib/oauth";

export const runtime = "nodejs";

/** RFC 7009 token revocation. Always 200 for unknown tokens. */
export async function POST(req: Request) {
  if (!oauthEnabled()) return json({}, 200);
  const form = new URLSearchParams(await req.text());
  const token = form.get("token");
  if (!token) return json({ error: "invalid_request", error_description: "token is required" }, 400);
  const client = form.get("client_id") || req.headers.get("authorization") ? await authenticateClient(req, form) : null;
  if ((form.get("client_id") || req.headers.get("authorization")) && !client) return json({ error: "invalid_client", error_description: "bad client credentials" }, 401);
  await revokeToken(token, client);
  return json({}, 200);
}
export const OPTIONS = preflight;
