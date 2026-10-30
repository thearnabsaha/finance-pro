"use client";
import { fmtDate } from "@/lib/month";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { foreclosure, schedule } from "@/lib/loan";
import { fmtEur, fmtInr } from "@/lib/money";
import type { Loan } from "@/lib/types";
import { toggleInstallment } from "@/app/actions";
import { Receipt, ReceiptLine } from "./receipt";

const D = ({ v, rate }: { v: number; rate: number }) => (
  <span className="num inline-flex flex-col items-end leading-tight"><span className="font-medium">{fmtInr(v)}</span><span className="font-mono text-[10px] text-muted-foreground">{fmtEur(v / rate)}</span></span>
);

export function Foreclosure({ loan, rate }: { loan: Loan; rate: number }) {
  const total = schedule(loan).length;
  const [after, setAfter] = useState(String(loan.paidInstallments.length));
  const n = Math.max(0, Math.min(total, Number(after) || 0));
  const fc = useMemo(() => foreclosure(loan, n), [loan, n]);
  return (
    <Receipt title="Foreclosure calculator" meta={`${loan.foreclosureFeePct}% fee`}>
      <div className="mb-3 grid gap-1.5">
        <Label className="label-mono">Close after EMI #</Label>
        <Input type="number" min={0} max={total} value={after} onChange={(e) => setAfter(e.target.value)} className="font-mono" />
      </div>
      <ReceiptLine label="Principal left"><D v={fc.principalLeft} rate={rate} /></ReceiptLine>
      <ReceiptLine label={`Fee (${loan.foreclosureFeePct}%)`}><D v={fc.fee} rate={rate} /></ReceiptLine>
      <ReceiptLine strong label="Pay to close"><D v={fc.total} rate={rate} /></ReceiptLine>
      <ReceiptLine label="vs remaining EMIs"><D v={fc.remainingEmis} rate={rate} /></ReceiptLine>
      <ReceiptLine label={fc.saved >= 0 ? "You save" : "Costs extra"}><span className={fc.saved >= 0 ? "text-positive" : "text-destructive"}><D v={Math.abs(fc.saved)} rate={rate} /></span></ReceiptLine>
    </Receipt>
  );
}

export function ScheduleTable({ loan, rate }: { loan: Loan; rate: number }) {
  const rows = schedule(loan);
  const [pending, start] = useTransition();
  const [showAll, setShowAll] = useState(false);
  const firstUnpaid = rows.findIndex((r) => !r.paid);
  const visible = showAll ? rows : rows.slice(Math.max(0, firstUnpaid - 3), Math.max(0, firstUnpaid - 3) + 12);
  return (
    <div className="rounded-xl border bg-card">
      <div className="max-h-[560px] overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 bg-card"><TableRow className="label-mono"><TableHead>#</TableHead><TableHead>Date</TableHead><TableHead className="text-right">EMI</TableHead><TableHead className="hidden sm:table-cell text-right">Interest</TableHead><TableHead className="hidden sm:table-cell text-right">Principal</TableHead><TableHead className="text-right">Balance</TableHead><TableHead className="text-center">Paid?</TableHead></TableRow></TableHeader>
          <TableBody>
            {visible.map((i) => (
              <TableRow key={i.n} className={i.paid ? "text-muted-foreground" : ""}>
                <TableCell className="font-mono text-xs">{String(i.n).padStart(2, "0")}</TableCell>
                <TableCell className="font-mono text-xs">{fmtDate(i.date, "dd MMM yy")}</TableCell>
                <TableCell className="text-right"><D v={i.emi} rate={rate} /></TableCell>
                <TableCell className="hidden sm:table-cell text-right"><D v={i.interest} rate={rate} /></TableCell>
                <TableCell className="hidden sm:table-cell text-right"><D v={i.principal} rate={rate} /></TableCell>
                <TableCell className="text-right"><D v={i.balance} rate={rate} /></TableCell>
                <TableCell className="text-center">
                  <Switch checked={i.paid} disabled={pending} aria-label={`EMI ${i.n} paid`} onCheckedChange={(v) => start(async () => { const r = await toggleInstallment(loan.id, i.n, v); if (!r.ok) toast.error(r.error); })} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="border-t p-2 text-center">
        <Button variant="ghost" size="sm" onClick={() => setShowAll((s) => !s)}>{showAll ? "Show fewer" : `Show all ${rows.length} installments`}</Button>
      </div>
    </div>
  );
}
