import "server-only";
import { unstable_cache } from "next/cache";

/**
 * Historical EUR→INR reference rates (ECB, via the free, keyless Frankfurter API).
 * The ₹ figures convert € rows at ONE rate (the current app rate), so they have no
 * per-date rate; this table gives "the rate of that day". Weekends / holidays use the last
 * published rate before the date.
 *
 * Speed: the table is kept in the shared data cache keyed only by the start date (open-ended
 * range, not "..today"), so a new day doesn't force a fresh call. After 12 h it is served stale
 * while it refreshes in the background, so page renders essentially never wait on this API.
 * A failed call throws inside the cache fn (= not cached) and the page falls back to today's rate.
 */
export type DailyRates = { rateOn: (date: string) => { rate: number; exact: boolean; fallback: boolean } };
type Table = [string, number][];

const fetchTable = unstable_cache(
  async (start: string): Promise<Table> => {
    const res = await fetch(`https://api.frankfurter.dev/v1/${start}..?base=EUR&symbols=INR`, { cache: "no-store", signal: AbortSignal.timeout(2500) });
    if (!res.ok) throw new Error(`frankfurter ${res.status}`);
    const j = (await res.json()) as { rates?: Record<string, { INR?: number }> };
    const t = Object.entries(j.rates ?? {}).filter(([, v]) => v.INR).map(([d, v]) => [d, v.INR!] as [string, number]).sort((a, b) => a[0].localeCompare(b[0]));
    if (!t.length) throw new Error("frankfurter: empty");
    return t;
  },
  ["fx-eur-inr-v2"],
  { revalidate: 12 * 3600, tags: ["fx"] },
);

/** In-process memo so repeated renders on a warm instance skip even the data-cache read. */
const memo = new Map<string, { at: number; p: Promise<Table> }>();

export async function getDailyRates(from: string, _to: string, current: number): Promise<DailyRates> {
  // Start at the 1st of the month a week before `from`, so the cache key changes at most monthly.
  const start = new Date(new Date(`${from}T00:00:00Z`).getTime() - 7 * 864e5).toISOString().slice(0, 7) + "-01";
  let table: Table = [];
  try {
    let m = memo.get(start);
    if (!m || Date.now() - m.at > 10 * 60_000) {
      m = { at: Date.now(), p: fetchTable(start) };
      m.p.catch(() => memo.delete(start));
      memo.set(start, m);
    }
    table = await m.p;
  } catch {
    /* offline / API down: every entry falls back to the current rate */
  }
  return {
    rateOn(date) {
      let hit: [string, number] | undefined;
      // binary search: last published rate on or before `date`
      let lo = 0, hi = table.length - 1;
      while (lo <= hi) { const mid = (lo + hi) >> 1; if (table[mid][0] <= date) { hit = table[mid]; lo = mid + 1; } else hi = mid - 1; }
      // A date more than 7 days past the last published rate (or no table) = no dated rate.
      if (!hit || (Date.parse(date) - Date.parse(hit[0])) / 864e5 > 7) return { rate: current, exact: false, fallback: true };
      return { rate: hit[1], exact: hit[0] === date, fallback: false };
    },
  };
}
