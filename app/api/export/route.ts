import { NextRequest } from "next/server";
import { loadFinance } from "@/lib/finance";
import { resolveMonth, monthOf } from "@/lib/month";

const esc = (v: unknown) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV export: /api/export?kind=expense|income|transfers&m=yyyy-MM|all */
export async function GET(req: NextRequest) {
  const kind = req.nextUrl.searchParams.get("kind") ?? "expense";
  const mParam = req.nextUrl.searchParams.get("m") ?? "all";
  const f = await loadFinance(resolveMonth(mParam === "all" ? undefined : mParam));
  const inMonth = (d: string) => mParam === "all" || monthOf(d) === mParam;
  let header: string[];
  let rows: unknown[][];
  if (kind === "transfers") {
    header = ["Date", "From", "To", "INR", "Note", "EUR"];
    rows = f.transfers.filter((t) => inMonth(t.date)).map((t) => [t.date, t.from, t.to, t.inr.toFixed(2), t.note, (t.inr / f.rate).toFixed(2)]);
  } else {
    header = ["Date", "Month", "Category", "Sub-category", "Name", "Details", "Note", "Country", "Amount", "Currency", "INR", "EUR", "Paid from type", "Paid from account"];
    rows = (kind === "income" ? f.income : f.expenses).filter((e) => inMonth(e.date)).map((e) => [
      e.date, monthOf(e.date), e.category, e.subCategory, e.name, e.details, e.note, e.country, e.amount, e.currency, e.inr.toFixed(2), e.eur.toFixed(2), e.paidFromType, e.paidFromAccount,
    ]);
  }
  const csv = [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${kind}-${mParam}.csv"` },
  });
}
