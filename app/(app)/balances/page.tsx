import type { Metadata } from "next";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Section } from "@/components/app/page-header";
import { Dual } from "@/components/app/dual";
import { TransferDialog, TransfersTable } from "@/components/app/transfers";
import { AccountDialog } from "@/components/app/edit-dialogs";
import { Reminders } from "@/components/app/widgets";
import { loadFinance } from "@/lib/finance";
import { fmt, toInr } from "@/lib/money";
import { monthLabel, monthOf, resolveMonth } from "@/lib/month";
import type { PageProps } from "@/lib/view";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Live balances" };

export default async function Balances({ searchParams }: PageProps) {
  const month = resolveMonth((await searchParams).m);
  const f = await loadFinance(month);
  const r = f.rate;
  const accounts = f.balances.filter((b) => b.account.type !== "card");
  const cards = f.balances.filter((b) => b.account.type === "card");
  const io = (name: string) => ({
    inc: f.mInc.filter((e) => e.paidFromAccount === name).reduce((a, e) => a + e.inr, 0),
    exp: f.mExp.filter((e) => e.paidFromAccount === name).reduce((a, e) => a + e.inr, 0),
  });
  const total = accounts.reduce((a, b) => a + b.inr, 0);
  const transfers = f.transfers.filter((t) => monthOf(t.date) === month);

  return (
    <>
      <PageHeader crumb={`Live balances · as of ${f.monthEnd}`} title="Live balances" intro="Opening balance + income in − expenses out ± transfers, computed from the logs.">
        <TransferDialog accounts={f.accounts.filter((a) => a.source !== "networth").map((a) => a.name)} />
        <AccountDialog />
        <Button variant="outline" className="h-9" asChild><a href={`/api/export?kind=transfers&m=${month}`}><Download className="size-4" /> Transfers CSV</a></Button>
      </PageHeader>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader><TableRow className="label-mono"><TableHead>Account</TableHead><TableHead className="hidden sm:table-cell">Type</TableHead><TableHead className="hidden md:table-cell text-right">Opening</TableHead><TableHead className="hidden md:table-cell text-right">In ({monthLabel(month)})</TableHead><TableHead className="hidden md:table-cell text-right">Out ({monthLabel(month)})</TableHead><TableHead className="text-right">Balance</TableHead><TableHead className="w-10" /></TableRow></TableHeader>
          <TableBody>
            {accounts.map((b) => {
              const x = io(b.account.name);
              const low = b.account.lowBalance && b.inr < b.account.lowBalance;
              return (
                <TableRow key={b.account.name}>
                  <TableCell className="font-medium">{b.account.name}{low && <Badge variant="destructive" className="ml-2 font-mono text-[10px] uppercase">low</Badge>}</TableCell>
                  <TableCell className="hidden sm:table-cell"><Badge variant="outline" className="font-mono text-[10px] uppercase">{b.account.type}</Badge></TableCell>
                  <TableCell className="num hidden text-right font-mono text-xs md:table-cell">{fmt(b.account.opening, b.account.currency)}</TableCell>
                  <TableCell className="num hidden text-right text-positive md:table-cell">{x.inc ? `+${Math.round(x.inc).toLocaleString("en-IN")}` : "—"}</TableCell>
                  <TableCell className="num hidden text-right md:table-cell">{x.exp ? `−${Math.round(x.exp).toLocaleString("en-IN")}` : "—"}</TableCell>
                  <TableCell className={cn("text-right", b.inr < 0 && "text-destructive")}><Dual inr={b.inr} eur={b.eur} /></TableCell>
                  <TableCell className="w-10"><AccountDialog account={b.account} /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFooter><TableRow><TableCell colSpan={2} className="label-mono">Total assets</TableCell><TableCell className="hidden md:table-cell" colSpan={3} /><TableCell className="text-right"><Dual inr={total} eur={total / r} /></TableCell><TableCell /></TableRow></TableFooter>
        </Table>
      </div>

      <Section title="Credit cards" sub="Outstanding = opening due + card spends − refunds − bill payments. A negative due (overpaid) shows as Credit. Set a limit and due day with the edit button.">
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader><TableRow className="label-mono"><TableHead>Card</TableHead><TableHead className="hidden sm:table-cell text-right">Spent ({monthLabel(month)})</TableHead><TableHead className="text-right">Outstanding</TableHead><TableHead className="hidden md:table-cell text-right">Limit</TableHead><TableHead className="text-right">Available</TableHead><TableHead className="hidden md:table-cell w-[18%]">Utilisation</TableHead><TableHead className="hidden sm:table-cell text-right">Due</TableHead><TableHead className="w-10" /></TableRow></TableHeader>
            <TableBody>
              {cards.map((b) => {
                const limit = b.account.limit ?? 0;
                const bal = Math.abs(b.inr) < 0.5 ? 0 : b.inr; // avoid "-₹0" from paise
                const due = Math.max(0, bal);
                const credit = Math.max(0, -bal);
                const avail = limit + credit - due;
                const util = limit ? (due / limit) * 100 : null;
                return (
                  <TableRow key={b.account.name}>
                    <TableCell className="font-medium">{b.account.name}{credit > 0 && <span className="ml-2 rounded border border-emerald-600/40 px-1.5 py-0.5 font-mono text-[10px] text-emerald-600">Overpaid</span>}</TableCell>
                    <TableCell className="hidden sm:table-cell text-right"><Dual inr={b.spentThisMonth ?? 0} eur={(b.spentThisMonth ?? 0) / r} /></TableCell>
                    <TableCell className="text-right">{credit > 0 ? <span className="text-emerald-600"><span className="label-mono mr-1 text-[10px]">Credit</span><Dual inr={credit} eur={credit / r} /></span> : <Dual inr={due} eur={due / r} />}</TableCell>
                    <TableCell className="hidden md:table-cell text-right">{limit ? <Dual inr={toInr(limit, "INR", r)} eur={limit / r} /> : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="text-right">{limit || credit ? <Dual inr={avail} eur={avail / r} /> : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="hidden md:table-cell">{util === null ? <span className="font-mono text-[10px] text-muted-foreground">n/a</span> : <><Progress value={Math.min(100, util)} className="h-1.5" /><span className="font-mono text-[10px] text-muted-foreground">{util.toFixed(0)}%</span></>}</TableCell>
                    <TableCell className="hidden sm:table-cell text-right font-mono text-xs">{b.account.dueDay ? `${b.account.dueDay}th` : "—"}</TableCell>
                    <TableCell className="w-10"><AccountDialog account={b.account} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Section>

      <Section title="Transfers" sub={`${monthLabel(month, true)} · own accounts, card bills, loan repayments, money lent.`}>
        <TransfersTable rows={transfers} rate={r} />
      </Section>

      <Section title="Reminders"><Reminders items={f.reminders} /></Section>
    </>
  );
}
