"use client";
import { fmtDate } from "@/lib/month";
import { useState, useTransition } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtEur, fmtInr } from "@/lib/money";
import type { Transfer } from "@/lib/types";
import { addTransfer, deleteTransfer } from "@/app/actions";

export function TransferDialog({ accounts }: { accounts: string[] }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [inr, setInr] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const pick = (v: string, set: (s: string) => void, label: string) => (
    <div className="grid gap-1.5"><Label className="label-mono">{label}</Label>
      <Select value={v || undefined} onValueChange={set}><SelectTrigger className="w-full"><SelectValue placeholder="Select" /></SelectTrigger>
        <SelectContent>{accounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent></Select></div>
  );
  const submit = () => start(async () => {
    const r = await addTransfer({ date, from, to, inr: Number(inr), note });
    if (r.ok) { toast.success("Transfer added"); setOpen(false); setInr(""); setNote(""); } else toast.error(r.error);
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="h-9 px-4"><Plus className="size-4" /> Transfer</Button></DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>New transfer</DialogTitle><DialogDescription>Between your own accounts, card bill payments, loan repayments, or money lent to friends (to “Friends owe me”).</DialogDescription></DialogHeader>
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">{pick(from, setFrom, "From")}{pick(to, setTo, "To")}</div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label className="label-mono">Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div className="grid gap-1.5"><Label className="label-mono">Amount ₹</Label><Input inputMode="decimal" className="font-mono" value={inr} onChange={(e) => setInr(e.target.value)} /></div>
          </div>
          <div className="grid gap-1.5"><Label className="label-mono">Note</Label><Input value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <Button className="h-10" disabled={pending || !from || !to || !(Number(inr) > 0)} onClick={submit}>Add transfer</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function TransfersTable({ rows, rate }: { rows: Transfer[]; rate: number }) {
  const [pending, start] = useTransition();
  if (!rows.length) return <p className="rounded-xl border border-dashed p-8 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">₹0 · no transfers this month</p>;
  return (
    <div className="rounded-xl border bg-card">
      <Table>
        <TableHeader><TableRow className="label-mono"><TableHead>Date</TableHead><TableHead>From → To</TableHead><TableHead className="hidden sm:table-cell">Note</TableHead><TableHead className="text-right">₹ / €</TableHead><TableHead className="w-10" /></TableRow></TableHeader>
        <TableBody>
          {rows.map((t) => (
            <TableRow key={t.id}>
              <TableCell className="font-mono text-xs text-muted-foreground">{fmtDate(t.date, "dd MMM")}</TableCell>
              <TableCell className="text-sm">{t.from} <ArrowRight className="inline size-3 text-muted-foreground" /> {t.to}</TableCell>
              <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">{t.note}</TableCell>
              <TableCell className="num text-right"><div className="font-semibold">{fmtInr(t.inr)}</div><div className="font-mono text-[11px] text-muted-foreground">{fmtEur(t.inr / rate)}</div></TableCell>
              <TableCell><Button variant="ghost" size="icon-sm" aria-label="Delete" disabled={pending} onClick={() => start(async () => { if (!confirm("Delete transfer?")) return; const r = await deleteTransfer(t.id); if (r.ok) toast.success("Deleted"); else toast.error(r.error); })}><Trash2 className="size-3.5" strokeWidth={1.5} /></Button></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
