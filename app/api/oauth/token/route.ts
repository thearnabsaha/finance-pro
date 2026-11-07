import { authenticateClient, exchangeCode, json, oauthEnabled, originFrom, preflight, refreshTokens } from "@/lib/oauth";

export const runtime = "nodejs";

/** Token endpoint: authorization_code (with PKCE) and refresh_token (rotating). */
export async function POST(req: Request) {
  if (!oauthEnabled()) return json({ error: "temporarily_unavailable", error_description: "OAuth needs DATABASE_URL" }, 503);
  const type = req.headers.get("content-type") ?? "";
  let form: URLSearchParams;
  if (type.includes("application/json")) {
    const b = (await req.json().catch(() => ({}))) as Record<string, string>;
    form = new URLSearchParams(Object.entries(b).map(([k, v]) => [k, String(v)]));
  } else {
    form = new URLSearchParams(await req.text());
  }
  const client = await authenticateClient(req, form);
  if (!client) return json({ error: "invalid_client", error_description: "unknown client or bad client credentials" }, 401, { "www-authenticate": 'Basic realm="finance-pro"' });
  const origin = originFrom(req.headers);
  const grant = form.get("grant_type");
  const res =
    grant === "authorization_code" ? await exchangeCode(client, form, origin)
    : grant === "refresh_token" ? await refreshTokens(client, form, origin)
    : { error: "unsupported_grant_type", error_description: "use authorization_code or refresh_token" };
  return "error" in res ? json(res, 400) : json(res);
}
export const OPTIONS = preflight;
