import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Section } from "@/components/app/page-header";
import { Dual } from "@/components/app/dual";
import { Receipt, ReceiptLine } from "@/components/app/receipt";
import { TrendChart, AssetsVsDebtBar } from "@/components/app/charts-lazy";
import { loadFinance } from "@/lib/finance";
import { outstanding } from "@/lib/loan";
import { monthLabel, resolveMonth } from "@/lib/month";
import type { PageProps } from "@/lib/view";

export const metadata: Metadata = { title: "Net worth" };

function SumTable({ title, rows, rate }: { title: string; rows: { name: string; inr: number; tag?: string }[]; rate: number }) {
  const total = rows.reduce((a, x) => a + x.inr, 0);
  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader><TableRow className="label-mono"><TableHead>{title}</TableHead><TableHead className="text-right">₹ / €</TableHead></TableRow></TableHeader>
        <TableBody>
          {rows.map((x) => (
            <TableRow key={x.name}><TableCell>{x.name}{x.tag && <span className="ml-2 font-mono text-[10px] uppercase text-muted-foreground">{x.tag}</span>}</TableCell><TableCell className="text-right"><Dual inr={x.inr} eur={x.inr / rate} /></TableCell></TableRow>
          ))}
        </TableBody>
        <TableFooter><TableRow><TableCell className="label-mono">Total</TableCell><TableCell className="text-right"><Dual inr={total} eur={total / rate} /></TableCell></TableRow></TableFooter>
      </Table>
    </div>
  );
}

export default async function NetWorth({ searchParams }: PageProps) {
  const month = resolveMonth((await searchParams).m);
  const f = await loadFinance(month);
  const r = f.rate;
  const assets = f.balances.filter((b) => b.account.type !== "card").map((b) => ({ name: b.account.name, inr: b.inr, tag: b.account.type === "blocked" ? "blocked" : b.account.type === "receivable" ? "owed to you" : undefined }));
  const liquid = f.balances.filter((b) => ["bank", "cash", "wallet"].includes(b.account.type)).map((b) => ({ name: b.account.name, inr: b.inr }));
  const liabilities = [
    ...f.loans.map((l) => ({ name: l.name, inr: outstanding(l), tag: l.emi ? `${l.annualRate}%` : "informal" })),
    ...f.balances.filter((b) => b.account.type === "card").map((b) => ({ name: `${b.account.name} dues`, inr: Math.max(0, b.inr) })),
  ];
  return (
    <>
      <PageHeader crumb={`Net worth · ${monthLabel(month, true)}`} title="Net worth" intro="Everything you own minus everything you owe. Expatrio is blocked, so there's a version without it." />
      <div className="grid gap-6 lg:grid-cols-[360px_1fr] [&>*]:min-w-0">
        <Receipt title="Net worth receipt" meta={f.monthEnd}>
          <ReceiptLine label="Assets"><Dual inr={f.pos.assets} eur={f.pos.assets / r} /></ReceiptLine>
          <ReceiptLine label="− Loans"><Dual inr={f.pos.loanDebt} eur={f.pos.loanDebt / r} /></ReceiptLine>
          <ReceiptLine label="− Card dues"><Dual inr={f.pos.cardDues} eur={f.pos.cardDues / r} /></ReceiptLine>
          <ReceiptLine strong label="Net worth"><Dual inr={f.pos.netWorth} eur={f.pos.netWorth / r} size="lg" /></ReceiptLine>
          <ReceiptLine label="Excl. blocked account"><Dual inr={f.pos.netWorthExBlocked} eur={f.pos.netWorthExBlocked / r} /></ReceiptLine>
        </Receipt>
        <div className="grid gap-4">
          <Card><CardHeader><CardTitle className="label-mono">Net worth over time</CardTitle></CardHeader><CardContent><TrendChart data={f.history} mode="networth" /></CardContent></Card>
          <Card><CardHeader><CardTitle className="label-mono">Assets vs debt</CardTitle></CardHeader><CardContent><AssetsVsDebtBar assets={f.pos.assets} cardDues={f.pos.cardDues} loanDebt={f.pos.loanDebt} /></CardContent></Card>
        </div>
      </div>
      <Section title="Breakdown">
        <div className="grid gap-4 lg:grid-cols-3">
          <SumTable title="Assets" rows={assets} rate={r} />
          <SumTable title="Liabilities" rows={liabilities} rate={r} />
          <SumTable title="Liquid assets" rows={liquid} rate={r} />
        </div>
      </Section>
    </>
  );
}
