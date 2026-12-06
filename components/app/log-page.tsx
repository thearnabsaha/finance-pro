import { Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "./page-header";
import { EntryDialog } from "./entry-form";
import { EntriesTable } from "./entries-table";
import { QuickAdd } from "./quick-add";
import { Receipt, ReceiptLine } from "./receipt";
import { Dual } from "./dual";
import { CurrencyToggle } from "./currency-toggle";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { loadFinance } from "@/lib/finance";
import { monthLabel, monthOf } from "@/lib/month";
import { fmtEur, fmtInr } from "@/lib/money";
import { accountOptions, quickDefaults } from "@/lib/view";
import type { EntryKind } from "@/lib/types";

export async function LogPage({ kind, month }: { kind: EntryKind; month: string }) {
  const f = await loadFinance(month);
  const rows = kind === "expense" ? f.mExp : f.mInc;
  const all = kind === "expense" ? f.expenses : f.income;
  const byCat = kind === "expense" ? f.expByCatAll : f.incByCat;
  const accts = accountOptions(f);
  const months = [...new Set(all.map((e) => monthOf(e.date)))].sort().reverse();
  const title = kind === "expense" ? "Expense log" : "Income log";

  return (
    <>
      <PageHeader crumb={`${title} · ${monthLabel(month, true)}`} title={title} intro={kind === "expense" ? "Every rupee and euro out. Filter, edit, or fix entries." : "Salary, course sales, paybacks and everything else coming in."}>
        <EntryDialog kind={kind} accounts={accts} rate={f.rate}><Button className="h-9 px-4 active:translate-y-px"><Plus className="size-4" /> Add {kind}</Button></EntryDialog>
        <Button variant="outline" className="h-9" asChild><a href={`/api/export?kind=${kind}&m=${month}`}><Download className="size-4" /> CSV (month)</a></Button>
        <Button variant="ghost" className="h-9" asChild><a href={`/api/export?kind=${kind}&m=all`}>CSV (all)</a></Button>
        <CurrencyToggle rate={f.rate} />
      </PageHeader>
      {kind === "expense" && <div className="mb-6"><QuickAdd defaults={quickDefaults(f)} /></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_300px] [&>*]:min-w-0">
        <EntriesTable kind={kind} rows={rows} accounts={accts} rate={f.rate} />
        <div>
          <Receipt title={kind === "expense" ? "Spent" : "Earned"} meta={monthLabel(month)}>
            {byCat.map((c) => <ReceiptLine key={c.name} label={c.name}><Dual inr={c.inr} eur={c.eur} /></ReceiptLine>)}
            <ReceiptLine strong label="Total"><Dual note="€ = sum of each entry at its own day's ECB rate" inr={kind === "expense" ? f.totals.expInr : f.totals.incInr} eur={kind === "expense" ? f.totals.expEur : f.totals.incEur} /></ReceiptLine>
            {kind === "expense" && (
              <div className="mt-2 font-mono text-[11px] text-muted-foreground">India {fmtInr(f.totals.expIndia)} · Germany {fmtEur(f.totals.expGermany)}</div>
            )}
          </Receipt>
        </div>
      </div>
      <Section title={`${kind === "expense" ? "Expenses" : "Income"} by month`} sub="History across all months with data.">
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader><TableRow className="label-mono"><TableHead>Month</TableHead><TableHead className="text-right">Entries</TableHead><TableHead className="text-right">₹</TableHead><TableHead className="text-right">€</TableHead></TableRow></TableHeader>
            <TableBody>
              {months.map((m) => {
                const r = all.filter((e) => monthOf(e.date) === m);
                const inr = r.reduce((a, e) => a + e.inr, 0);
                const eur = r.reduce((a, e) => a + e.eur, 0);
                return (
                  <TableRow key={m} className={m === month ? "bg-muted/60" : ""}>
                    <TableCell className="font-mono text-xs uppercase">{monthLabel(m, true)}</TableCell>
                    <TableCell className="num text-right">{r.length}</TableCell>
                    <TableCell className="num text-right font-semibold">{fmtInr(inr)}</TableCell>
                    <TableCell className="num text-right font-mono text-xs text-muted-foreground">{fmtEur(eur)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Section>
    </>
  );
}
