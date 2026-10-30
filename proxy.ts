import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, authEnabled, verifySession } from "@/lib/auth";

/** Single-user gate. Public: /login, /offline, PWA assets, and /api/mcp (own bearer auth). */
export async function proxy(req: NextRequest) {
  if (!authEnabled()) return NextResponse.next();
  const ok = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (ok) return NextResponse.next();
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    "/((?!login|offline|api/mcp|_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons/|splash/|apple-touch-icon.png|robots.txt).*)",
  ],
};
