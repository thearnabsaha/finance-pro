import "server-only";
import { neon } from "@neondatabase/serverless";

/**
 * Minimal OAuth 2.1 authorization server for the MCP endpoint, following the MCP authorization spec
 * (2025-06-18 / 2025-11-25): RFC 9728 protected-resource metadata, RFC 8414 server metadata,
 * PKCE (S256 only), RFC 8707 resource indicators, RFC 7591 dynamic client registration,
 * Client ID Metadata Documents, RFC 7009 revocation, RFC 9207 `iss` in the redirect.
 * Single user: the "resource owner" is whoever knows APP_USERNAME / APP_PASSWORD.
 * Codes and tokens are random 256-bit strings stored only as SHA-256 hashes.
 */

export const SCOPE = "finance";
export const ACCESS_TTL_S = 60 * 60; // 1 hour
export const REFRESH_TTL_S = 60 * 24 * 60 * 60; // 60 days
const CODE_TTL_S = 5 * 60;
const CIMD_TTL_MS = 24 * 60 * 60 * 1000;

const db = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
};
export const oauthEnabled = () => Boolean(process.env.DATABASE_URL);

// ---------- URLs ----------
export function originFrom(h: Headers) {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}
export const mcpUrl = (o: string) => `${o}/api/mcp`;
export const prmUrl = (o: string) => `${o}/.well-known/oauth-protected-resource/api/mcp`;

export function protectedResourceMetadata(o: string) {
  return {
    resource: mcpUrl(o),
    authorization_servers: [o],
    scopes_supported: [SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "Finance Pro",
    resource_documentation: `${o}/connect`,
  };
}

export function authorizationServerMetadata(o: string) {
  return {
    issuer: o,
    authorization_endpoint: `${o}/oauth/authorize`,
    token_endpoint: `${o}/api/oauth/token`,
    registration_endpoint: `${o}/api/oauth/register`,
    revocation_endpoint: `${o}/api/oauth/revoke`,
    scopes_supported: [SCOPE],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    revocation_endpoint_auth_methods_supported: ["none", "client_secret_post", "client_secret_basic"],
    client_id_metadata_document_supported: true,
    authorization_response_iss_parameter_supported: true,
    service_documentation: `${o}/connect`,
  };
}

/** The token is for this MCP endpoint only (RFC 8707). Accepts the URL with or without a trailing slash. */
export function resourceOk(o: string, resource: string | null | undefined) {
  if (!resource) return true;
  return resource.replace(/\/+$/, "") === mcpUrl(o) || resource.replace(/\/+$/, "") === o;
}

// ---------- crypto helpers ----------
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  Buffer.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf)).toString("base64url");
export const randomToken = (prefix: string) => `${prefix}_${b64url(crypto.getRandomValues(new Uint8Array(32)))}`;
export async function sha256(s: string) {
  return Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))).toString("hex");
}
async function pkceOk(verifier: string, challenge: string) {
  if (!/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier)) return false;
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(d) === challenge;
}

// ---------- clients ----------
export interface Client {
  client_id: string;
  client_name: string;
  client_uri?: string | null;
  redirect_uris: string[];
  token_endpoint_auth_method: string;
  client_secret_hash?: string | null;
  kind: "dcr" | "cimd";
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
export const isLoopback = (u: URL) => u.protocol === "http:" && LOOPBACK.has(u.hostname);

/** Redirect URIs a client may register: https, http loopback (native apps), or a private-use scheme (e.g. cursor://). */
export function redirectUriValid(raw: string) {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.hash) return false;
  if (u.protocol === "https:") return true;
  if (u.protocol === "http:") return LOOPBACK.has(u.hostname);
  return /^[a-z][a-z0-9+.-]*:$/.test(u.protocol) && !["javascript:", "data:", "file:", "vbscript:", "blob:", "about:", "ftp:", "ws:", "wss:"].includes(u.protocol);
}

/** Exact match, except loopback redirects match on any port (RFC 8252 §7.3; Claude Code, Gemini CLI, Codex use ephemeral ports). */
export function redirectMatches(client: Client, raw: string) {
  if (client.redirect_uris.includes(raw)) return true;
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (!isLoopback(u)) return false;
  return client.redirect_uris.some((r) => {
    try {
      const v = new URL(r);
      return isLoopback(v) && v.hostname === u.hostname && v.pathname === u.pathname && v.search === u.search;
    } catch { return false; }
  });
}

const rowToClient = (r: Record<string, unknown>): Client => ({
  client_id: String(r.client_id),
  client_name: String(r.client_name ?? ""),
  client_uri: (r.client_uri as string) ?? null,
  redirect_uris: (r.redirect_uris as string[]) ?? [],
  token_endpoint_auth_method: String(r.token_endpoint_auth_method ?? "none"),
  client_secret_hash: (r.client_secret_hash as string) ?? null,
  kind: (r.kind as "dcr" | "cimd") ?? "dcr",
});

function cimdUrlAllowed(raw: string) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" || !u.pathname || u.pathname === "/" || u.username || u.password || u.hash) return false;
    const h = u.hostname;
    if (LOOPBACK.has(h) || h.endsWith(".local") || h.endsWith(".internal") || /^[\d.]+$/.test(h) || h.includes(":") || h.startsWith("[")) return false;
    return true;
  } catch { return false; }
}

/** Client ID Metadata Document: the client_id is an https URL whose JSON describes the client. Cached for a day. */
async function fetchCimd(url: string): Promise<Client | null> {
  if (!cimdUrlAllowed(url)) return null;
  try {
    const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(5000), headers: { accept: "application/json" }, cache: "no-store" });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > 20_000) return null;
    const doc = JSON.parse(text) as Record<string, unknown>;
    const redirects = Array.isArray(doc.redirect_uris) ? doc.redirect_uris.filter((x): x is string => typeof x === "string" && redirectUriValid(x)) : [];
    if (doc.client_id !== url || !redirects.length) return null;
    // Public clients only (no private_key_jwt here). ChatGPT's document says private_key_jwt but also lists
    // "none" in token_endpoint_auth_methods_supported, and uses "none" when that's all we advertise.
    const method = typeof doc.token_endpoint_auth_method === "string" ? doc.token_endpoint_auth_method : "none";
    const supported = Array.isArray(doc.token_endpoint_auth_methods_supported) ? doc.token_endpoint_auth_methods_supported : [];
    if (method !== "none" && !supported.includes("none")) return null;
    const name = typeof doc.client_name === "string" ? doc.client_name.slice(0, 100) : new URL(url).hostname;
    const uri = typeof doc.client_uri === "string" ? doc.client_uri.slice(0, 300) : null;
    await db()`INSERT INTO oauth_clients (client_id, client_name, client_uri, redirect_uris, token_endpoint_auth_method, kind, metadata, fetched_at)
      VALUES (${url}, ${name}, ${uri}, ${JSON.stringify(redirects)}::jsonb, 'none', 'cimd', ${JSON.stringify(doc)}::jsonb, now())
      ON CONFLICT (client_id) DO UPDATE SET client_name = EXCLUDED.client_name, client_uri = EXCLUDED.client_uri,
        redirect_uris = EXCLUDED.redirect_uris, metadata = EXCLUDED.metadata, fetched_at = now()`;
    return { client_id: url, client_name: name, client_uri: uri, redirect_uris: redirects, token_endpoint_auth_method: "none", kind: "cimd" };
  } catch {
    return null;
  }
}

export async function getClient(clientId: string | null | undefined): Promise<Client | null> {
  if (!clientId || clientId.length > 500) return null;
  const rows = await db()`SELECT * FROM oauth_clients WHERE client_id = ${clientId}`;
  const row = rows[0];
  if (clientId.startsWith("https://")) {
    if (row && Date.now() - new Date(String(row.fetched_at)).getTime() < CIMD_TTL_MS) return rowToClient(row);
    return (await fetchCimd(clientId)) ?? (row ? rowToClient(row) : null);
  }
  return row ? rowToClient(row) : null;
}

/** RFC 7591 dynamic client registration (open, as the MCP spec expects). */
export async function registerClient(body: Record<string, unknown>) {
  const redirects = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
  if (!redirects.length || redirects.length > 10 || !redirects.every((r) => typeof r === "string" && r.length <= 500 && redirectUriValid(r))) {
    return { error: "invalid_redirect_uri", error_description: "redirect_uris must be https, http loopback or a private-use scheme" } as const;
  }
  const grantTypes = Array.isArray(body.grant_types) ? body.grant_types : ["authorization_code", "refresh_token"];
  if (!grantTypes.every((g) => g === "authorization_code" || g === "refresh_token")) {
    return { error: "invalid_client_metadata", error_description: "only authorization_code and refresh_token are supported" } as const;
  }
  const method = typeof body.token_endpoint_auth_method === "string" ? body.token_endpoint_auth_method : "none";
  if (!["none", "client_secret_post", "client_secret_basic"].includes(method)) {
    return { error: "invalid_client_metadata", error_description: "token_endpoint_auth_method must be none, client_secret_post or client_secret_basic" } as const;
  }
  const clientId = randomToken("fpc");
  const secret = method === "none" ? null : randomToken("fpcs");
  const name = typeof body.client_name === "string" && body.client_name.trim() ? body.client_name.trim().slice(0, 100) : "MCP client";
  const uri = typeof body.client_uri === "string" ? body.client_uri.slice(0, 300) : null;
  const meta = { ...body, redirect_uris: redirects, client_secret: undefined };
  await db()`INSERT INTO oauth_clients (client_id, client_secret_hash, client_name, client_uri, redirect_uris, token_endpoint_auth_method, kind, metadata)
    VALUES (${clientId}, ${secret ? await sha256(secret) : null}, ${name}, ${uri}, ${JSON.stringify(redirects)}::jsonb, ${method}, 'dcr', ${JSON.stringify(meta)}::jsonb)`;
  return {
    client_id: clientId,
    ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}),
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: name,
    redirect_uris: redirects,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: method,
    scope: SCOPE,
  };
}

/** Client authentication at the token/revocation endpoints. Public clients send only client_id. */
export async function authenticateClient(req: Request, form: URLSearchParams): Promise<Client | null> {
  let id = form.get("client_id");
  let secret = form.get("client_secret");
  const basic = req.headers.get("authorization")?.match(/^Basic\s+(.+)$/i);
  if (basic) {
    const [u, p] = Buffer.from(basic[1], "base64").toString().split(":");
    id = decodeURIComponent(u ?? "");
    secret = decodeURIComponent(p ?? "");
  }
  const client = await getClient(id);
  if (!client) return null;
  if (client.client_secret_hash) {
    if (!secret || (await sha256(secret)) !== client.client_secret_hash) return null;
  }
  return client;
}

// ---------- codes & tokens ----------
export async function createCode(p: { clientId: string; redirectUri: string; challenge: string; scope: string; resource: string }) {
  const code = randomToken("fpcode");
  await db()`DELETE FROM oauth_codes WHERE expires_at < now() - interval '1 day'`;
  await db()`INSERT INTO oauth_codes (code_hash, client_id, redirect_uri, code_challenge, scope, resource, expires_at)
    VALUES (${await sha256(code)}, ${p.clientId}, ${p.redirectUri}, ${p.challenge}, ${p.scope}, ${p.resource}, now() + make_interval(secs => ${CODE_TTL_S}))`;
  return code;
}

type TokenOk = { access_token: string; token_type: "Bearer"; expires_in: number; refresh_token: string; scope: string };
type TokenErr = { error: string; error_description: string };

async function issue(grantId: string, scope: string): Promise<TokenOk> {
  const access = randomToken("fpat");
  const refresh = randomToken("fprt");
  const sql = db();
  await sql.transaction([
    sql`INSERT INTO oauth_tokens (token_hash, grant_id, kind, expires_at) VALUES (${await sha256(access)}, ${grantId}, 'access', now() + make_interval(secs => ${ACCESS_TTL_S}))`,
    sql`INSERT INTO oauth_tokens (token_hash, grant_id, kind, expires_at) VALUES (${await sha256(refresh)}, ${grantId}, 'refresh', now() + make_interval(secs => ${REFRESH_TTL_S}))`,
    sql`DELETE FROM oauth_tokens WHERE expires_at < now() - interval '7 days'`,
  ]);
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TTL_S, refresh_token: refresh, scope };
}

export async function exchangeCode(client: Client, form: URLSearchParams, origin: string): Promise<TokenOk | TokenErr> {
  const code = form.get("code") ?? "";
  const verifier = form.get("code_verifier") ?? "";
  const redirectUri = form.get("redirect_uri") ?? "";
  if (!code || !verifier) return { error: "invalid_request", error_description: "code and code_verifier are required" };
  // Single use: mark used atomically.
  const rows = await db()`UPDATE oauth_codes SET used_at = now() WHERE code_hash = ${await sha256(code)} AND used_at IS NULL AND expires_at > now() RETURNING *`;
  const row = rows[0];
  if (!row) return { error: "invalid_grant", error_description: "code is invalid, expired or already used" };
  if (row.client_id !== client.client_id) return { error: "invalid_grant", error_description: "code was issued to another client" };
  if (redirectUri && redirectUri !== row.redirect_uri) return { error: "invalid_grant", error_description: "redirect_uri does not match" };
  if (!(await pkceOk(verifier, String(row.code_challenge)))) return { error: "invalid_grant", error_description: "PKCE verification failed" };
  const resource = form.get("resource");
  if (!resourceOk(origin, resource)) return { error: "invalid_target", error_description: "unknown resource" };
  const grantId = randomToken("fpg");
  await db()`INSERT INTO oauth_grants (id, client_id, client_name, scope, resource) VALUES (${grantId}, ${client.client_id}, ${client.client_name}, ${String(row.scope)}, ${String(row.resource)})`;
  return issue(grantId, String(row.scope));
}

/** Refresh tokens rotate: each one works once and is replaced (OAuth 2.1 §4.3.1 for public clients). */
const REFRESH_GRACE_S = 60;

export async function refreshTokens(client: Client, form: URLSearchParams, origin: string): Promise<TokenOk | TokenErr> {
  const token = form.get("refresh_token") ?? "";
  if (!token) return { error: "invalid_request", error_description: "refresh_token is required" };
  if (!resourceOk(origin, form.get("resource"))) return { error: "invalid_target", error_description: "unknown resource" };
  const rows = await db()`UPDATE oauth_tokens t SET revoked_at = now() FROM oauth_grants g
    WHERE t.token_hash = ${await sha256(token)} AND t.kind = 'refresh' AND t.revoked_at IS NULL AND t.expires_at > now()
      AND g.id = t.grant_id AND g.revoked_at IS NULL
    RETURNING g.id AS grant_id, g.client_id, g.scope`;
  let row = rows[0];
  if (!row) {
    // Retry grace: a client whose refresh response was lost in transit (proxies/egress gateways such
    // as Muse's) retries with the token we just rotated. Accept it for REFRESH_GRACE_S after rotation,
    // as long as the connection itself has not been revoked.
    const again = await db()`SELECT g.id AS grant_id, g.client_id, g.scope FROM oauth_tokens t JOIN oauth_grants g ON g.id = t.grant_id
      WHERE t.token_hash = ${await sha256(token)} AND t.kind = 'refresh' AND t.expires_at > now()
        AND t.revoked_at > now() - make_interval(secs => ${REFRESH_GRACE_S}) AND g.revoked_at IS NULL`;
    row = again[0];
  }
  if (!row) return { error: "invalid_grant", error_description: "refresh token is invalid, expired or revoked" };
  if (row.client_id !== client.client_id) return { error: "invalid_grant", error_description: "refresh token was issued to another client" };
  return issue(String(row.grant_id), String(row.scope));
}

/** Valid, unexpired, unrevoked OAuth access token for this MCP endpoint? */
export async function verifyAccessToken(token: string) {
  if (!oauthEnabled() || !token.startsWith("fpat_")) return false;
  const rows = await db()`UPDATE oauth_grants g SET last_used_at = now() FROM oauth_tokens t
    WHERE t.token_hash = ${await sha256(token)} AND t.kind = 'access' AND t.revoked_at IS NULL AND t.expires_at > now()
      AND g.id = t.grant_id AND g.revoked_at IS NULL
    RETURNING g.id`;
  return rows.length > 0;
}

/** RFC 7009: revoking either token ends the whole grant (the app connection). */
export async function revokeToken(token: string, client: Client | null) {
  const rows = await db()`SELECT t.grant_id, g.client_id FROM oauth_tokens t JOIN oauth_grants g ON g.id = t.grant_id WHERE t.token_hash = ${await sha256(token)}`;
  const row = rows[0];
  if (!row || (client && row.client_id !== client.client_id)) return;
  await revokeGrant(String(row.grant_id));
}

export async function revokeGrant(id: string) {
  const sql = db();
  await sql.transaction([
    sql`UPDATE oauth_grants SET revoked_at = now() WHERE id = ${id} AND revoked_at IS NULL`,
    sql`UPDATE oauth_tokens SET revoked_at = now() WHERE grant_id = ${id} AND revoked_at IS NULL`,
  ]);
}

export interface GrantRow { id: string; client_name: string; client_id: string; created_at: string; last_used_at: string | null; active: boolean }
/** Active connections: grants with a refresh token that still works. */
export async function listGrants(): Promise<GrantRow[]> {
  if (!oauthEnabled()) return [];
  const rows = await db()`SELECT g.id, g.client_name, g.client_id, g.created_at, g.last_used_at,
      EXISTS (SELECT 1 FROM oauth_tokens t WHERE t.grant_id = g.id AND t.kind = 'refresh' AND t.revoked_at IS NULL AND t.expires_at > now()) AS active
    FROM oauth_grants g WHERE g.revoked_at IS NULL ORDER BY coalesce(g.last_used_at, g.created_at) DESC LIMIT 50`;
  return rows.map((r) => ({ id: String(r.id), client_name: String(r.client_name), client_id: String(r.client_id), created_at: String(r.created_at), last_used_at: r.last_used_at ? String(r.last_used_at) : null, active: Boolean(r.active) }))
    .filter((g) => g.active);
}

// ---------- CORS (browser-based MCP clients, e.g. MCP Inspector) ----------
export const CORS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, mcp-protocol-version, mcp-session-id, last-event-id",
  "access-control-expose-headers": "www-authenticate, mcp-session-id, mcp-protocol-version",
  "access-control-max-age": "86400",
};
export const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", pragma: "no-cache", ...CORS, ...extra } });
export const preflight = () => new Response(null, { status: 204, headers: CORS });
