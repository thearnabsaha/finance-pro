import "server-only";
import { SCOPE, getClient, mcpUrl, redirectMatches, resourceOk, type Client } from "./oauth";

export const AUTH_PARAMS = ["response_type", "client_id", "redirect_uri", "state", "scope", "code_challenge", "code_challenge_method", "resource"] as const;
export type AuthParams = Partial<Record<(typeof AUTH_PARAMS)[number], string>>;

export type AuthCheck =
  | { kind: "ok"; client: Client; redirectUri: string; state?: string; scope: string; challenge: string; resource: string }
  /** Can't trust the redirect URI: show the error on our own page, never redirect. */
  | { kind: "fatal"; message: string }
  /** Redirect URI is valid: report the error back to the client. */
  | { kind: "redirect"; url: string };

export function errorRedirect(redirectUri: string, origin: string, error: string, description: string, state?: string) {
  const u = new URL(redirectUri);
  u.searchParams.set("error", error);
  u.searchParams.set("error_description", description);
  if (state) u.searchParams.set("state", state);
  u.searchParams.set("iss", origin);
  return u.toString();
}

export async function checkAuthorize(p: AuthParams, origin: string): Promise<AuthCheck> {
  const client = await getClient(p.client_id);
  if (!client) return { kind: "fatal", message: "This app isn't registered with Finance Pro (unknown client_id). Remove the connector in your AI app and add it again." };
  const redirectUri = p.redirect_uri ?? (client.redirect_uris.length === 1 ? client.redirect_uris[0] : "");
  if (!redirectUri || !redirectMatches(client, redirectUri)) return { kind: "fatal", message: "The redirect address doesn't match what this app registered, so Finance Pro won't send it a code." };
  const fail = (e: string, d: string): AuthCheck => ({ kind: "redirect", url: errorRedirect(redirectUri, origin, e, d, p.state) });
  if (p.response_type !== "code") return fail("unsupported_response_type", "only response_type=code is supported");
  if (!p.code_challenge || p.code_challenge_method !== "S256") return fail("invalid_request", "PKCE with code_challenge_method=S256 is required");
  if (!/^[A-Za-z0-9\-_]{43,128}$/.test(p.code_challenge)) return fail("invalid_request", "malformed code_challenge");
  if (!resourceOk(origin, p.resource)) return fail("invalid_target", "resource must be this server's MCP endpoint");
  const requested = (p.scope ?? "").split(/\s+/).filter(Boolean);
  if (requested.some((s) => s !== SCOPE && s !== "offline_access")) return fail("invalid_scope", `the only scope is "${SCOPE}"`);
  return { kind: "ok", client, redirectUri, state: p.state, scope: SCOPE, challenge: p.code_challenge, resource: mcpUrl(origin) };
}
