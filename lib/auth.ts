import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "finance_session";
export const SESSION_DAYS = 30;

/** Auth is on only when APP_PASSWORD is set (demo/local without it stays open). */
export const authEnabled = () => Boolean(process.env.APP_PASSWORD);

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ chars) when APP_PASSWORD is set");
  return new TextEncoder().encode(s);
}

export async function createSession() {
  return new SignJWT({ sub: "owner" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
}

export async function verifySession(token?: string) {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return payload.sub === "owner";
  } catch {
    return false;
  }
}

/** Constant-time string compare via SHA-256 digests (equal length, no early exit). */
export async function safeEqual(a: string, b: string) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

/** Bearer-token check for /api/mcp. Requires MCP_TOKEN in production; open in demo when unset. */
export async function checkBearer(header: string | null) {
  const token = process.env.MCP_TOKEN;
  if (!token) return process.env.NODE_ENV !== "production" && !authEnabled();
  const m = header?.match(/^Bearer\s+(.+)$/i);
  return m ? safeEqual(m[1].trim(), token) : false;
}

// Best-effort login rate limit (per server instance): 5 failures / 15 min per IP.
const WINDOW = 15 * 60 * 1000;
const MAX = 5;
const g = globalThis as unknown as { __loginHits?: Map<string, number[]> };
const hits = (): Map<string, number[]> => (g.__loginHits ??= new Map());
export function rateLimited(ip: string) {
  const now = Date.now();
  const arr = (hits().get(ip) ?? []).filter((t) => now - t < WINDOW);
  hits().set(ip, arr);
  return arr.length >= MAX;
}
export function recordFailure(ip: string) {
  hits().set(ip, [...(hits().get(ip) ?? []), Date.now()]);
}
export const clearFailures = (ip: string) => hits().delete(ip);
