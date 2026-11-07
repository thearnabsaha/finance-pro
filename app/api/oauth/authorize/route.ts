import { cookies } from "next/headers";
import { SESSION_COOKIE, SESSION_DAYS, clearFailures, createSession, rateLimited, recordFailure, safeEqual, verifySession } from "@/lib/auth";
import { createCode, originFrom } from "@/lib/oauth";
import { AUTH_PARAMS, checkAuthorize, errorRedirect, type AuthParams } from "@/lib/oauth-authorize";

export const runtime = "nodejs";

const see = (url: string) => new Response(null, { status: 303, headers: { location: url, "cache-control": "no-store" } });

/** Consent form target (POST from /oauth/authorize). Re-validates everything, then redirects to the client. */
export async function POST(req: Request) {
  const origin = originFrom(req.headers);
  // CSRF: only accept the form from our own page (the session cookie is SameSite=Lax as well).
  const from = req.headers.get("origin");
  if (from && from !== origin) return new Response("Cross-site request refused", { status: 403 });
  if (!from && req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return new Response("Cross-site request refused", { status: 403 });

  const form = await req.formData();
  const p: AuthParams = {};
  for (const k of AUTH_PARAMS) { const v = form.get(k); if (typeof v === "string" && v) p[k] = v; }
  const back = (err: string) => {
    const u = new URL("/oauth/authorize", origin);
    for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v);
    u.searchParams.set("login_error", err);
    return see(u.toString());
  };

  const check = await checkAuthorize(p, origin);
  if (check.kind === "fatal") return back("invalid");
  if (check.kind === "redirect") return see(check.url);

  if (form.get("decision") !== "allow") {
    return see(errorRedirect(check.redirectUri, origin, "access_denied", "The user declined", check.state));
  }

  const jar = await cookies();
  let signedIn = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!signedIn) {
    const username = String(form.get("username") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!username || !password) return back("empty");
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (rateLimited(ip)) return back("rate");
    const [u, pw] = await Promise.all([safeEqual(username, process.env.APP_USERNAME ?? "\0"), safeEqual(password, process.env.APP_PASSWORD ?? "\0")]);
    if (!(u && pw) || !process.env.APP_USERNAME || !process.env.APP_PASSWORD) {
      recordFailure(ip);
      await new Promise((r) => setTimeout(r, 400));
      return back("wrong");
    }
    clearFailures(ip);
    signedIn = true;
    jar.set(SESSION_COOKIE, await createSession(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 24 * 60 * 60 });
  }

  const code = await createCode({ clientId: check.client.client_id, redirectUri: check.redirectUri, challenge: check.challenge, scope: check.scope, resource: check.resource });
  const u = new URL(check.redirectUri);
  u.searchParams.set("code", code);
  if (check.state) u.searchParams.set("state", check.state);
  u.searchParams.set("iss", origin);
  return see(u.toString());
}
