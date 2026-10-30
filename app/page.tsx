import Link from "next/link";
import { ArrowRight, Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, Section } from "@/components/app/page-header";
import { EntryDialog } from "@/components/app/entry-form";
import { QuickAdd } from "@/components/app/quick-add";
import { CurrencyToggle } from "@/components/app/currency-toggle";
import { fmtEur, fmtInr } from "@/lib/money";
import { DonutCard, AssetsVsDebtBar, TrendChart } from "@/components/app/charts-lazy";
import { BudgetTable, Reminders, StatStrip, TierCard } from "@/components/app/widgets";
import { loadFinance } from "@/lib/finance";
import { monthLabel, resolveMonth } from "@/lib/month";
import { accountOptions, quickDefaults, type PageProps } from "@/lib/view";

const PER_DAY = "€ = sum of each entry converted at the ECB rate of its own date";

export default async function Dashboard({ searchParams }: PageProps) {
  const month = resolveMonth((await searchParams).m);
  const f = await loadFinance(month);
  const r = f.rate;
  const accts = accountOptions(f);
  const assetSlices = f.balances.filter((b) => b.account.type !== "card" && b.inr > 0).map((b) => ({ name: b.account.name, inr: b.inr, eur: b.eur })).sort((a, b) => b.inr - a.inr);

  return (
    <>
      <PageHeader crumb={`Dashboard · ${monthLabel(month, true)}`} title="Where did the money go?" intro="Income, spending, balances and debt for the month, in rupees and euros.">
        <EntryDialog kind="expense" accounts={accts} rate={r}><Button className="h-9 px-4 active:translate-y-px"><Plus className="size-4" /> Expense</Button></EntryDialog>
        <EntryDialog kind="income" accounts={accts} rate={r}><Button variant="outline" className="h-9 px-4"><Plus className="size-4" /> Income</Button></EntryDialog>
        <Button variant="ghost" className="h-9" asChild><a href={`/api/export?kind=expense&m=${month}`}><Download className="size-4" /> CSV</a></Button>
        <CurrencyToggle rate={r} />
      </PageHeader>

      <QuickAdd defaults={quickDefaults(f)} />

      <div className="mt-6">
        <StatStrip items={[
          { label: "Income", inr: f.totals.incInr, eur: f.totals.incEur, tone: "pos", hint: `${f.mInc.length} entries`, note: PER_DAY },
          { label: "Expense", inr: f.totals.expInr, eur: f.totals.expEur, hint: `${f.mExp.length} entries · with loan EMI`, note: PER_DAY },
          { label: "Expense except loan", inr: f.totals.expInr - f.totals.loanInr, eur: f.totals.expEur - f.totals.loanEur, hint: `${f.mExp.length - f.totals.loanCount} entries · no EMI`, note: PER_DAY },
          { label: "Fixed expense", inr: f.totals.fixedInr, eur: f.totals.fixedEur, hint: "rent, bills, subscriptions, EMI", note: PER_DAY },
          { label: "Total debt", inr: f.pos.debt, eur: f.pos.debt / r, tone: "neg", hint: "today's balance", note: `Point-in-time: € at today's rate ₹${r.toFixed(2)}/€` },
        ]} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px] [&>*]:min-w-0">
        <div>
          <h2 className="mb-3 text-xl font-semibold tracking-tight">Reminders</h2>
          <Reminders items={f.reminders} />
        </div>
        <TierCard inr={f.totals.expInr} eur={f.totals.expEur} monthName={monthLabel(month)} />
      </div>

      <Section title="Breakdown" sub={f.totals.loanInr > 0 ? `Loan EMIs are left out of the expense pie: ${fmtInr(f.totals.loanInr)} · ${fmtEur(f.totals.loanEur)} excluded.` : "Loan EMIs are left out of the expense pie."}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><CardHeader><CardTitle className="label-mono">Expenses by category</CardTitle></CardHeader><CardContent><DonutCard data={f.expByCat} rate={r} empty="₹0 · no expenses except loan" /></CardContent></Card>
          <Card><CardHeader><CardTitle className="label-mono">Income by source</CardTitle></CardHeader><CardContent><DonutCard data={f.incByCat} rate={r} empty="₹0 · no income" /></CardContent></Card>
          <Card><CardHeader><CardTitle className="label-mono">Assets</CardTitle></CardHeader><CardContent><DonutCard data={assetSlices} rate={r} /></CardContent></Card>
          <Card><CardHeader><CardTitle className="label-mono">Assets vs debt</CardTitle></CardHeader><CardContent><AssetsVsDebtBar assets={f.pos.assets} cardDues={f.pos.cardDues} loanDebt={f.pos.loanDebt} /></CardContent></Card>
        </div>
      </Section>

      <Section title="Budget vs actual" sub={`${monthLabel(month, true)} · India ₹ + Germany € combined`} action={<Button variant="ghost" size="sm" asChild><Link href={`/budgets?m=${month}`}>All budgets <ArrowRight className="size-3" /></Link></Button>}>
        <BudgetTable rows={f.budgetRows} rate={r} compact />
      </Section>

      <Section title="Trends" sub="Month by month, up to the selected month.">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><CardHeader><CardTitle className="label-mono">Income vs expenses</CardTitle></CardHeader><CardContent><TrendChart data={f.history} mode="flow" /></CardContent></Card>
          <Card><CardHeader><CardTitle className="label-mono">Net worth over time</CardTitle></CardHeader><CardContent><TrendChart data={f.history} mode="networth" /></CardContent></Card>
        </div>
      </Section>
    </>
  );
}
