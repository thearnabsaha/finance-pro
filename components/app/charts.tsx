"use client";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { compactInr, fmtEur, fmtInr } from "@/lib/money";
import { monthLabel } from "@/lib/month";

const COLORS = Array.from({ length: 8 }, (_, i) => `var(--chart-${i + 1})`);
type Slice = { name: string; inr: number; eur: number };

export function DonutCard({ data, rate, empty = "Nothing yet" }: { data: Slice[]; rate: number; empty?: string }) {
  const total = data.reduce((a, d) => a + d.inr, 0);
  const top = data.slice(0, 7);
  const rest = data.slice(7).reduce((a, d) => a + d.inr, 0);
  const restEur = data.slice(7).reduce((a, d) => a + d.eur, 0);
  const slices = rest > 0 ? [...top, { name: "Other", inr: rest, eur: restEur || rest / rate }] : top;
  const config: ChartConfig = Object.fromEntries(slices.map((s, i) => [s.name, { label: s.name, color: COLORS[i % 8] }]));
  if (!total) return <p className="py-12 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">{empty}</p>;
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[160px_1fr]">
      <ChartContainer config={config} className="mx-auto aspect-square h-[160px]">
        <PieChart>
          <ChartTooltip content={<ChartTooltipContent hideLabel formatter={(v, n) => <span className="font-mono">{n}: {fmtInr(Number(v))}</span>} />} />
          <Pie data={slices} dataKey="inr" nameKey="name" innerRadius={48} outerRadius={76} strokeWidth={2} stroke="var(--card)">
            {slices.map((s, i) => <Cell key={s.name} fill={COLORS[i % 8]} />)}
          </Pie>
        </PieChart>
      </ChartContainer>
      <table className="w-full text-sm">
        <tbody>
          {slices.map((s, i) => (
            <tr key={s.name} className="border-b border-dashed last:border-0">
              <td className="py-1"><span className="mr-2 inline-block size-2 rounded-full" style={{ background: COLORS[i % 8] }} />{s.name}</td>
              <td className="num text-right font-medium"><span className="ccy-inr">{fmtInr(s.inr)}</span><span className="ccy-eur">{fmtEur(s.eur)}</span></td>
              <td className="num hidden text-right font-mono text-[11px] text-muted-foreground sm:table-cell"><span className="ccy-inr">{fmtEur(s.eur)}</span><span className="ccy-eur">{fmtInr(s.inr)}</span></td>
              <td className="num w-12 text-right font-mono text-[11px] text-muted-foreground">{((s.inr / total) * 100).toFixed(0)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AssetsVsDebtBar({ assets, cardDues, loanDebt }: { assets: number; cardDues: number; loanDebt: number }) {
  const data = [{ name: "Assets", assets, cards: 0, loans: 0 }, { name: "Debt", assets: 0, cards: cardDues, loans: loanDebt }];
  const config: ChartConfig = { assets: { label: "Assets", color: "var(--chart-2)" }, cards: { label: "Card dues", color: "var(--chart-4)" }, loans: { label: "Loans", color: "var(--chart-7)" } };
  return (
    <ChartContainer config={config} className="h-[180px] w-full">
      <BarChart data={data} layout="vertical" margin={{ left: 0, right: 12 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="name" tickLine={false} axisLine={false} width={56} className="font-mono text-xs" />
        <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => Number(v) ? <span className="font-mono">{config[String(n)]?.label}: {fmtInr(Number(v))}</span> : null} />} />
        <Bar dataKey="assets" stackId="a" fill="var(--color-assets)" radius={6} />
        <Bar dataKey="cards" stackId="a" fill="var(--color-cards)" />
        <Bar dataKey="loans" stackId="a" fill="var(--color-loans)" radius={[0, 6, 6, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

export function TrendChart({ data, mode }: { data: { month: string; income: number; expenses: number; netWorth: number }[]; mode: "flow" | "networth" }) {
  const rows = data.map((d) => ({ ...d, label: monthLabel(d.month) }));
  if (mode === "networth") {
    const config: ChartConfig = { netWorth: { label: "Net worth", color: "var(--chart-1)" } };
    return (
      <ChartContainer config={config} className="h-[220px] w-full">
        <LineChart data={rows} margin={{ left: 8, right: 12, top: 8 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 3" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} className="font-mono text-[10px] uppercase" />
          <YAxis tickLine={false} axisLine={false} tickFormatter={compactInr} width={56} className="font-mono text-[10px]" />
          <ChartTooltip content={<ChartTooltipContent formatter={(v) => <span className="font-mono">{fmtInr(Number(v))}</span>} />} />
          <Line dataKey="netWorth" stroke="var(--color-netWorth)" strokeWidth={2} dot={{ r: 3 }} type="monotone" />
        </LineChart>
      </ChartContainer>
    );
  }
  const config: ChartConfig = { income: { label: "Income", color: "var(--chart-2)" }, expenses: { label: "Expenses", color: "var(--chart-1)" } };
  return (
    <ChartContainer config={config} className="h-[220px] w-full">
      <BarChart data={rows} margin={{ left: 8, right: 12, top: 8 }}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} className="font-mono text-[10px] uppercase" />
        <YAxis tickLine={false} axisLine={false} tickFormatter={compactInr} width={56} className="font-mono text-[10px]" />
        <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => <span className="font-mono">{config[String(n)]?.label}: {fmtInr(Number(v))}</span>} />} />
        <Bar dataKey="income" fill="var(--color-income)" radius={4} />
        <Bar dataKey="expenses" fill="var(--color-expenses)" radius={4} />
      </BarChart>
    </ChartContainer>
  );
}
