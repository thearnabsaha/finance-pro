import { NextResponse } from "next/server";

/** Live EUR→INR rate from open.er-api.com, cached for a day. */
export async function GET() {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/EUR", { next: { revalidate: 86400 } });
    const json = (await res.json()) as { result?: string; rates?: Record<string, number>; time_last_update_utc?: string };
    const inr = json.rates?.INR;
    if (!inr) throw new Error("No INR rate in response");
    return NextResponse.json({ rate: Math.round(inr * 100) / 100, updated: json.time_last_update_utc });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 502 });
  }
}
