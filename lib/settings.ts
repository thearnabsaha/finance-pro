import "server-only";
import { cookies } from "next/headers";
import { unstable_cache } from "next/cache";
import { DEFAULT_RATE } from "./money";
import { getRepo } from "./repo";
import type { Settings } from "./types";

export const RATE_COOKIE = "eur_rate";

/** Today's EUR→INR market rate (open.er-api.com), cached for a day. Replaces the sheet's daily 'Net Worth'!B2. */
const marketRate = unstable_cache(
  async (): Promise<number | null> => {
    const res = await fetch("https://open.er-api.com/v6/latest/EUR", { cache: "no-store", signal: AbortSignal.timeout(2500) });
    const inr = ((await res.json()) as { rates?: Record<string, number> }).rates?.INR;
    if (!inr) throw new Error("no INR rate");
    return Math.round(inr * 100) / 100;
  },
  ["market-eur-inr-v1"],
  { revalidate: 86400, tags: ["fx"] },
);

/** Rate priority: legacy cookie → saved rate (settings table / demo memory) → today's market rate → default 106.76. */
export async function getSettings(): Promise<Settings> {
  const c = (await cookies()).get(RATE_COOKIE)?.value;
  if (c) {
    const [v, src] = decodeURIComponent(c).split("|");
    const n = Number(v);
    if (n > 0) return { rate: n, rateSource: src || "manual" };
  }
  const stored = await getRepo().getStoredRate().catch(() => null);
  if (stored) return { rate: stored.rate, rateSource: stored.source };
  const live = await marketRate().catch(() => null);
  if (live) return { rate: live, rateSource: "market (daily)" };
  return { rate: DEFAULT_RATE, rateSource: "default" };
}
