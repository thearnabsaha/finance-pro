import type { Metadata } from "next";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { PageHeader, Section } from "@/components/app/page-header";
import { Dual } from "@/components/app/dual";
import { Receipt, ReceiptLine } from "@/components/app/receipt";
import { Foreclosure, ScheduleTable } from "@/components/app/loan-client";
import { Reminders } from "@/components/app/widgets";
import { LoanDialog } from "@/components/app/edit-dialogs";
import { loadFinance } from "@/lib/finance";
import { outstanding, schedule } from "@/lib/loan";
import { resolveMonth } from "@/lib/month";
import type { PageProps } from "@/lib/view";

export const metadata: Metadata = { title: "Loans" };

export default async function Loans({ searchParams }: PageProps) {
  const month = resolveMonth((await searchParams).m);
  const f = await loadFinance(month);
  const r = f.rate;
  const scheduled = f.loans.filter((l) => l.emi > 0);
  const cardDues = f.pos.cardDues;
  const rows = f.loans.map((l) => {
    const s = schedule(l);
    const left = s.filter((i) => !i.paid);
    return { l, out: outstanding(l), emisLeft: left.length, toPay: l.emi ? left.reduce((a, i) => a + i.emi, 0) : outstanding(l), last: left.at(-1)?.date, pct: l.principal ? (1 - outstanding(l) / l.principal) * 100 : 0 };
  });
  const loanFree = rows.reduce((a, x) => a + x.toPay, 0) + cardDues;
  const debitAccounts = f.accounts.filter((a) => a.source !== "networth" && a.type !== "card").map((a) => a.name);
  const loanReminders = f.reminders.filter((x) => /EMI/.test(x.title));

  return (
    <>
      <PageHeader crumb="Loans" title="Road to loan-free" intro="Amortisation schedule, paid ticks, foreclosure maths and the one number that matters.">
        <LoanDialog accounts={debitAccounts} />
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px] [&>*]:min-w-0">
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader><TableRow className="label-mono"><TableHead>All loans</TableHead><TableHead className="hidden sm:table-cell text-right">Principal</TableHead><TableHead className="text-right">Outstanding</TableHead><TableHead className="hidden md:table-cell text-right">EMIs left</TableHead><TableHead className="text-right">Total to pay</TableHead><TableHead className="hidden md:table-cell w-[16%]">Repaid</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map(({ l, out, emisLeft, toPay, last, pct }) => (
                <TableRow key={l.id}>
                  <TableCell><div className="flex items-start justify-between gap-2"><div className="min-w-[7rem] max-w-[10rem] whitespace-normal sm:max-w-[18rem]"><div className="font-medium">{l.name}</div><div className="font-mono text-[11px] text-muted-foreground">{l.emi ? `${l.annualRate}% · EMI ₹${l.emi.toLocaleString("en-IN")} on ${l.emiDay}th · ends ${last ?? "—"}` : "informal · no schedule"}</div></div><LoanDialog loan={l} accounts={debitAccounts} /></div></TableCell>
                  <TableCell className="hidden sm:table-cell text-right"><Dual inr={l.principal} eur={l.principal / r} /></TableCell>
                  <TableCell className="text-right"><Dual inr={out} eur={out / r} /></TableCell>
                  <TableCell className="hidden md:table-cell text-right font-mono">{l.emi ? emisLeft : "—"}</TableCell>
                  <TableCell className="text-right"><Dual inr={toPay} eur={toPay / r} /></TableCell>
                  <TableCell className="hidden md:table-cell"><Progress value={pct} className="h-1.5 [&>[data-slot=progress-indicator]]:bg-positive" /><span className="font-mono text-[10px] text-muted-foreground">{pct.toFixed(0)}%</span></TableCell>
                </TableRow>
              ))}
              <TableRow><TableCell>Credit card dues</TableCell><TableCell className="hidden sm:table-cell" /><TableCell className="text-right"><Dual inr={cardDues} eur={cardDues / r} /></TableCell><TableCell className="hidden md:table-cell" /><TableCell className="text-right"><Dual inr={cardDues} eur={cardDues / r} /></TableCell><TableCell className="hidden md:table-cell" /></TableRow>
            </TableBody>
            <TableFooter><TableRow><TableCell className="label-mono" colSpan={2}>Total to be loan-free</TableCell><TableCell className="hidden md:table-cell" colSpan={2} /><TableCell className="text-right"><Dual inr={loanFree} eur={loanFree / r} size="lg" /></TableCell><TableCell className="hidden md:table-cell" /></TableRow></TableFooter>
          </Table>
        </div>
        <Receipt title="Loan-free receipt" meta="incl. family loan">
          {rows.map((x) => <ReceiptLine key={x.l.id} label={x.l.name}><Dual inr={x.toPay} eur={x.toPay / r} /></ReceiptLine>)}
          <ReceiptLine label="Card dues"><Dual inr={cardDues} eur={cardDues / r} /></ReceiptLine>
          <ReceiptLine strong label="Freedom costs"><Dual inr={loanFree} eur={loanFree / r} size="lg" /></ReceiptLine>
        </Receipt>
      </div>
      {loanReminders.length > 0 && <Section title="Upcoming"><Reminders items={loanReminders} /></Section>}
      {scheduled.map((l) => (
        <Section key={l.id} title={`${l.name} · schedule`} sub="Tick installments as paid. Reducing-balance amortisation.">
          <div className="grid gap-6 lg:grid-cols-[1fr_340px] [&>*]:min-w-0">
            <ScheduleTable loan={l} rate={r} />
            <Foreclosure loan={l} rate={r} />
          </div>
        </Section>
      ))}
    </>
  );
}
