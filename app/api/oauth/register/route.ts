import { json, oauthEnabled, preflight, registerClient } from "@/lib/oauth";

export const runtime = "nodejs";

// Best-effort abuse limit per server instance: 30 registrations / hour / IP.
const g = globalThis as unknown as { __dcr?: Map<string, number[]> };
const hits = (g.__dcr ??= new Map());

/** RFC 7591 dynamic client registration. */
export async function POST(req: Request) {
  if (!oauthEnabled()) return json({ error: "temporarily_unavailable", error_description: "OAuth needs DATABASE_URL" }, 503);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t: number) => now - t < 3600_000);
  if (arr.length >= 30) return json({ error: "too_many_requests", error_description: "slow down" }, 429);
  hits.set(ip, [...arr, now]);
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 10_000) return json({ error: "invalid_client_metadata", error_description: "metadata too large" }, 400);
    body = JSON.parse(text);
  } catch {
    return json({ error: "invalid_client_metadata", error_description: "body must be JSON" }, 400);
  }
  const res = await registerClient(body);
  return "error" in res ? json(res, 400) : json(res, 201);
}
export const OPTIONS = preflight;
