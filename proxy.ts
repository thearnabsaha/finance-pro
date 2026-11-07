import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, authEnabled, verifySession } from "@/lib/auth";

/** The public landing page lives at /welcome and is shown at "/" to signed-out visitors. */
const LANDING = "/welcome";

/**
 * Single-user gate. Public: the landing page, /login, /offline, PWA assets, the OG image,
 * /api/mcp (own bearer/OAuth auth), the OAuth endpoints (/oauth/authorize has its own sign-in) and /.well-known. Signed in, "/" is the dashboard, exactly as before.
 */
export async function proxy(req: NextRequest) {
  if (!authEnabled()) return NextResponse.next();
  const ok = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const { pathname, search } = req.nextUrl;
  if (pathname === LANDING) return ok ? NextResponse.redirect(new URL("/", req.url)) : NextResponse.next();
  if (ok) return NextResponse.next();
  if (pathname === "/") {
    const url = req.nextUrl.clone();
    url.pathname = LANDING;
    url.search = "";
    // Same URL, different content per session: keep shared caches from mixing them up.
    const res = NextResponse.rewrite(url);
    res.headers.set("Vary", "Cookie");
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/((?!login|offline|api/mcp|api/oauth|oauth/|\\.well-known/|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons/|splash/|landing/|apple-touch-icon.png|og.png|robots.txt|sitemap.xml).*)",
  ],
};
