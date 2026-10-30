import type { Metadata } from "next";
import { PageHeader, Section } from "@/components/app/page-header";
import { BudgetEditor } from "@/components/app/budget-editor";
import { TierCard, TierList } from "@/components/app/widgets";
import { loadFinance } from "@/lib/finance";
import { monthLabel, resolveMonth } from "@/lib/month";
import type { PageProps } from "@/lib/view";

export const metadata: Metadata = { title: "Budgets" };

export default async function Budgets({ searchParams }: PageProps) {
  const month = resolveMonth((await searchParams).m);
  const f = await loadFinance(month);
  return (
    <>
      <PageHeader crumb={`Budgets · ${monthLabel(month, true)}`} title="Budget vs actual" intro="Monthly budget per category: rupees for India, euros for Germany. Same budget every month." />
      <BudgetEditor rows={f.budgetRows} rate={f.rate} />
      <Section title="Spender tiers" sub="Where this month's total puts you. Purely for shame and sharing.">
        <div className="grid gap-6 lg:grid-cols-[1fr_340px] [&>*]:min-w-0">
          <TierList inr={f.totals.expInr} />
          <TierCard inr={f.totals.expInr} eur={f.totals.expEur} monthName={monthLabel(month)} />
        </div>
      </Section>
    </>
  );
}
