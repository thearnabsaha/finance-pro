import { AlertTriangle, BellRing, Info } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORY_EMOJI } from "@/lib/categories";
import { fmtInr } from "@/lib/money";
import { TIERS, tierFor } from "@/lib/tiers";
import { fmtDate } from "@/lib/month";
import type { Finance } from "@/lib/finance";
import { cn } from "@/lib/utils";
import { Receipt } from "./receipt";
import { Ccy, Dual } from "./dual";

export function StatStrip({ items }: { items: { label: string; inr: number; eur: number; hint?: string; tone?: "pos" | "neg"; note?: string }[] }) {
  return (
    <Receipt title="Receipt · totals" meta={`${items.length} lines`} flush>
      <div className="grid grid-cols-2 gap-px bg-border/60 lg:grid-cols-5">
        {items.map((s, i) => {
          // Odd count on the 2-column phone grid: the last cell spans both columns, centred.
          const lone = items.length % 2 === 1 && i === items.length - 1;
          return (
          <div key={s.label} className={cn("bg-card px-5 py-4", lone && "col-span-2 text-center lg:col-span-1 lg:text-left")}>
            <p className="label-mono mb-2">{s.label}</p>
            <Dual inr={s.inr} eur={s.eur} size="lg" align={lone ? "center" : "left"} note={s.note} className={cn(lone && "lg:items-start", s.tone === "pos" && "text-positive", s.tone === "neg" && "text-destructive")} />
            {s.hint && <p className="mt-1 text-xs text-muted-foreground">{s.hint}</p>}
          </div>
          );
        })}
      </div>
    </Receipt>
  );
}

export function Reminders({ items }: { items: Finance["reminders"] }) {
  if (!items.length) return <p className="rounded-xl border border-dashed p-6 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">All clear · no reminders</p>;
  return (
    <ul className="grid gap-2">
      {items.map((r, i) => {
        const Icon = r.level === "danger" ? AlertTriangle : r.level === "warn" ? BellRing : Info;
        return (
          <li key={i} className={cn("flex items-start gap-3 rounded-xl border bg-card px-3 py-2.5", r.level === "danger" && "border-destructive/40")}>
            <Icon className={cn("mt-0.5 size-4 shrink-0", r.level === "danger" ? "text-destructive" : r.level === "warn" ? "text-chart-4" : "text-muted-foreground")} strokeWidth={1.5} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{r.title}</p>
              <p className="text-xs text-muted-foreground">{r.detail}</p>
            </div>
            {r.due && <span className="shrink-0 text-right font-mono text-[11px] leading-tight text-muted-foreground">{fmtDate(r.due, "d MMM")}{r.days !== undefined && <><br /><span className={cn(r.level === "danger" ? "text-destructive" : r.level === "warn" ? "text-chart-4" : "")}>{r.days < 0 ? `${-r.days}d late` : r.days === 0 ? "today" : `${r.days}d left`}</span></>}</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function TierCard({ inr, eur, monthName }: { inr: number; eur: number; monthName: string }) {
  const t = tierFor(inr);
  const next = TIERS[TIERS.indexOf(t) + 1];
  return (
    <Receipt title="Spender tier" meta={monthName} barcode footer={<p className="label-mono text-center">{next ? `${fmtInr(next.min - inr)} more to unlock ${next.emoji} ${next.name}. Please don't.` : "Max tier reached. Legendary."}</p>}>
      <div className="text-center">
        <div className="text-5xl">{t.emoji}</div>
        <p className="mt-2 text-xl font-semibold tracking-tight">{t.name}</p>
        <p className="text-sm text-muted-foreground">{t.quip}</p>
        <p className="num mt-3 font-mono text-sm"><Ccy inr={inr} eur={eur} /> · <Ccy inr={inr} eur={eur} alt /> spent</p>
      </div>
    </Receipt>
  );
}

export function TierList({ inr }: { inr: number }) {
  const cur = tierFor(inr);
  return (
    <ul className="grid gap-1.5 sm:grid-cols-2">
      {TIERS.map((t) => (
        <li key={t.name} className={cn("flex items-center gap-3 rounded-xl border px-3 py-2 text-sm", t === cur ? "bg-primary text-primary-foreground" : "bg-card")}>
          <span className="text-lg">{t.emoji}</span>
          <span className="flex-1 font-medium">{t.name}</span>
          <span className={cn("font-mono text-[11px]", t === cur ? "opacity-80" : "text-muted-foreground")}>
            {t.max === Infinity ? `${fmtInr(t.min)}+` : `${fmtInr(t.min)}–${fmtInr(t.max)}`}<span className="opacity-70">/mo</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function BudgetTable({ rows, rate, compact }: { rows: Finance["budgetRows"]; rate: number; compact?: boolean }) {
  const shown = compact ? rows.filter((r) => r.totalInr > 0 || r.actualInr > 0).sort((a, b) => b.actualInr - a.actualInr) : rows;
  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="label-mono">
            <TableHead>Category</TableHead>
            <TableHead className="text-right">Actual</TableHead>
            <TableHead className="text-right">Budget</TableHead>
            <TableHead className="w-[30%]">Used</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((r) => {
            const pct = r.totalInr ? (r.actualInr / r.totalInr) * 100 : r.actualInr ? 100 : 0;
            return (
              <TableRow key={r.category}>
                <TableCell><span className="mr-1.5">{CATEGORY_EMOJI[r.category] ?? "•"}</span>{r.category}</TableCell>
                <TableCell className="text-right"><Dual inr={r.actualInr} eur={r.actualInr / rate} /></TableCell>
                <TableCell className="text-right">{r.totalInr ? <Dual inr={r.totalInr} eur={r.totalInr / rate} /> : <span className="font-mono text-xs text-muted-foreground">no budget</span>}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Progress value={Math.min(100, pct)} className={cn("h-1.5", pct > 100 && "[&>[data-slot=progress-indicator]]:bg-destructive", pct <= 80 && pct > 0 && "[&>[data-slot=progress-indicator]]:bg-positive")} />
                    <span className={cn("num w-10 text-right font-mono text-[11px]", pct > 100 ? "text-destructive" : "text-muted-foreground")}>{r.totalInr ? `${pct.toFixed(0)}%` : "—"}</span>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
