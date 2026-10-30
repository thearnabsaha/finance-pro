"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, authEnabled, clearFailures, createSession, rateLimited, recordFailure, safeEqual } from "@/lib/auth";

export async function login(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const next = String(form.get("next") || "/");
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (!authEnabled()) redirect(safeNext);
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
  if (rateLimited(ip)) return { error: "Too many attempts. Try again in 15 minutes." };
  const ok = await safeEqual(String(form.get("password") ?? ""), process.env.APP_PASSWORD!);
  if (!ok) {
    recordFailure(ip);
    await new Promise((r) => setTimeout(r, 400));
    return { error: "Wrong password." };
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
