"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, authEnabled, clearFailures, createSession, rateLimited, recordFailure, safeEqual } from "@/lib/auth";

export type LoginState = { error?: string; username?: string } | undefined;

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const next = String(form.get("next") || "/");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (!authEnabled()) redirect(safeNext);
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!username && !password) return { error: "Enter your username and password.", username };
  if (!username) return { error: "Enter your username.", username };
  if (!password) return { error: "Enter your password.", username };
  if (username.length > 100 || password.length > 200) return { error: "Wrong username or password.", username };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
  if (rateLimited(ip)) return { error: "Too many attempts. Try again in 15 minutes.", username };
  const expectedUser = process.env.APP_USERNAME;
  if (!expectedUser) return { error: "Login is not configured (APP_USERNAME missing).", username };
  // Both compares always run (constant time, no early exit that reveals which field was wrong).
  const [userOk, passOk] = await Promise.all([safeEqual(username, expectedUser), safeEqual(password, process.env.APP_PASSWORD!)]);
  if (!(userOk && passOk)) {
    recordFailure(ip);
    await new Promise((r) => setTimeout(r, 400));
    return { error: "Wrong username or password.", username };
  }
  clearFailures(ip);
  (await cookies()).set(SESSION_COOKIE, await createSession(), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
  });
  redirect(safeNext);
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
