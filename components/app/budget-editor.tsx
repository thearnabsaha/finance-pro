"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORY_EMOJI } from "@/lib/categories";
import { fmtEur, fmtInr } from "@/lib/money";
import type { Finance } from "@/lib/finance";
import { saveBudget } from "@/app/actions";
import { cn } from "@/lib/utils";

function Bar({ actual, budget }: { actual: number; budget: number }) {
  const pct = budget ? (actual / budget) * 100 : actual ? 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <Progress value={Math.min(100, pct)} className={cn("h-1.5 w-20", pct > 100 && "[&>[data-slot=progress-indicator]]:bg-destructive")} />
      <span className={cn("num font-mono text-[10px]", pct > 100 ? "text-destructive" : "text-muted-foreground")}>{budget ? `${pct.toFixed(0)}%` : "—"}</span>
    </div>
  );
}

function Row({ r }: { r: Finance["budgetRows"][number] }) {
  const [india, setIndia] = useState(String(r.india));
  const [germany, setGermany] = useState(String(r.germany));
  const [pending, start] = useTransition();
  const dirty = Number(india) !== r.india || Number(germany) !== r.germany;
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap"><span className="mr-1.5">{CATEGORY_EMOJI[r.category] ?? "•"}</span>{r.category}</TableCell>
      <TableCell><Input value={india} onChange={(e) => setIndia(e.target.value)} inputMode="decimal" className="h-7 w-24 font-mono text-xs" aria-label={`${r.category} India budget`} /></TableCell>
      <TableCell className="num text-right">{fmtInr(r.actualIndia)}</TableCell>
      <TableCell><Bar actual={r.actualIndia} budget={r.india} /></TableCell>
      <TableCell><Input value={germany} onChange={(e) => setGermany(e.target.value)} inputMode="decimal" className="h-7 w-20 font-mono text-xs" aria-label={`${r.category} Germany budget`} /></TableCell>
      <TableCell className="num text-right">{fmtEur(r.actualGermany)}</TableCell>
      <TableCell><Bar actual={r.actualGermany} budget={r.germany} /></TableCell>
      <TableCell>
        <Button size="icon-sm" variant={dirty ? "default" : "ghost"} disabled={!dirty || pending} aria-label="Save" onClick={() => start(async () => { const x = await saveBudget(r.category, Number(india) || 0, Number(germany) || 0); if (x.ok) toast.success(`Budget saved: ${r.category}`); else toast.error(x.error); })}><Check className="size-3.5" /></Button>
      </TableCell>
    </TableRow>
  );
}

export function BudgetEditor({ rows, rate }: { rows: Finance["budgetRows"]; rate: number }) {
  const bI = rows.reduce((a, r) => a + r.india, 0), aI = rows.reduce((a, r) => a + r.actualIndia, 0);
  const bG = rows.reduce((a, r) => a + r.germany, 0), aG = rows.reduce((a, r) => a + r.actualGermany, 0);
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="label-mono"><TableHead>Category</TableHead><TableHead>Budget 🇮🇳 ₹</TableHead><TableHead className="text-right">Actual ₹</TableHead><TableHead /><TableHead>Budget 🇩🇪 €</TableHead><TableHead className="text-right">Actual €</TableHead><TableHead /><TableHead /></TableRow>
        </TableHeader>
        <TableBody>{rows.map((r) => <Row key={`${r.category}-${r.india}-${r.germany}`} r={r} />)}</TableBody>
        <TableFooter>
          <TableRow>
            <TableCell className="label-mono">Totals</TableCell>
            <TableCell className="num font-mono text-xs">{fmtInr(bI)}</TableCell>
            <TableCell className="num text-right font-semibold">{fmtInr(aI)}</TableCell>
            <TableCell><Bar actual={aI} budget={bI} /></TableCell>
            <TableCell className="num font-mono text-xs">{fmtEur(bG)}</TableCell>
            <TableCell className="num text-right font-semibold">{fmtEur(aG)}</TableCell>
            <TableCell><Bar actual={aG} budget={bG} /></TableCell>
            <TableCell className="font-mono text-[10px] text-muted-foreground">Σ {fmtInr(aI + aG * rate)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
