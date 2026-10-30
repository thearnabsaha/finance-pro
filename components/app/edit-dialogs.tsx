"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Account, AccountType, Loan } from "@/lib/types";
import { deleteAccount, deleteLoan, saveAccount, saveLoan } from "@/app/actions";

const TYPES: AccountType[] = ["bank", "card", "cash", "wallet", "crypto", "blocked", "receivable"];
const numOrU = (v: string) => (v.trim() === "" ? undefined : Number(v));
const F = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="grid gap-1.5"><Label className="label-mono">{label}</Label>{children}</div>;
const str = (v: number | undefined) => (v === undefined ? "" : String(v));

/** Add / edit an account, card or hand-typed asset (what used to be typed into the sheet). */
export function AccountDialog({ account }: { account?: Account }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(account?.name ?? "");
  const [type, setType] = useState<AccountType>(account?.type ?? "bank");
  const [currency, setCurrency] = useState<"INR" | "EUR">(account?.currency ?? "INR");
  const [opening, setOpening] = useState(str(account?.opening));
  const [countedFrom, setCountedFrom] = useState(account?.countedFrom ?? "");
  const [limit, setLimit] = useState(str(account?.limit));
  const [dueDay, setDueDay] = useState(str(account?.dueDay));
  const [low, setLow] = useState(str(account?.lowBalance));
  const [nwOnly, setNwOnly] = useState(account?.source === "networth");
  const [pending, start] = useTransition();
  const card = type === "card";
  const submit = () => start(async () => {
    const r = await saveAccount({
      name, type, currency, opening: Number(opening) || 0, countedFrom: countedFrom || undefined,
      limit: card ? numOrU(limit) : undefined, dueDay: card ? numOrU(dueDay) : undefined, lowBalance: card ? undefined : numOrU(low), source: nwOnly ? "networth" : "app",
    }, account?.name);
    if (r.ok) { toast.success(account ? "Account saved" : "Account added"); setOpen(false); } else toast.error(r.error);
  });
  const remove = () => start(async () => {
    if (!account || !confirm(`Delete “${account.name}”? Its log entries stay.`)) return;
    const r = await deleteAccount(account.name);
    if (r.ok) { toast.success("Deleted"); setOpen(false); } else toast.error(r.error);
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {account
          ? <Button variant="ghost" size="icon-sm" aria-label="Edit"><Pencil className="size-3.5" strokeWidth={1.5} /></Button>
          : <Button variant="outline" className="h-9"><Plus className="size-4" /> Account</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{account ? "Edit account" : "New account"}</DialogTitle>
          <DialogDescription>To re-sync with a bank app, type its balance as the opening and set “Counted from” to the next day. The name must match “Paid from account” in the logs.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <F label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></F>
          <div className="grid grid-cols-2 gap-3">
            <F label="Type"><Select value={type} onValueChange={(v) => setType(v as AccountType)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent></Select></F>
            <F label="Currency"><Select value={currency} onValueChange={(v) => setCurrency(v as "INR" | "EUR")}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="INR">INR ₹</SelectItem><SelectItem value="EUR">EUR €</SelectItem></SelectContent></Select></F>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <F label={card ? "Opening due" : "Opening balance"}><Input inputMode="decimal" className="font-mono" value={opening} onChange={(e) => setOpening(e.target.value)} placeholder="0" /></F>
            <F label="Counted from"><Input type="date" value={countedFrom} onChange={(e) => setCountedFrom(e.target.value)} /></F>
          </div>
          {card ? (
            <div className="grid grid-cols-2 gap-3">
              <F label="Limit ₹"><Input inputMode="decimal" className="font-mono" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="—" /></F>
              <F label="Bill due day"><Input inputMode="numeric" className="font-mono" value={dueDay} onChange={(e) => setDueDay(e.target.value)} placeholder="1–31" /></F>
            </div>
          ) : (
            <F label="Low-balance alert ₹"><Input inputMode="decimal" className="font-mono" value={low} onChange={(e) => setLow(e.target.value)} placeholder="—" /></F>
          )}
          <label className="flex items-center justify-between gap-3 text-sm"><span>Net-worth only <span className="text-muted-foreground">(hide from paid-from pickers)</span></span><Switch checked={nwOnly} onCheckedChange={setNwOnly} /></label>
          <div className="flex gap-2">
            {account && <Button variant="outline" className="h-10" disabled={pending} onClick={remove} aria-label="Delete account"><Trash2 className="size-4" strokeWidth={1.5} /></Button>}
            <Button className="h-10 flex-1" disabled={pending || !name.trim()} onClick={submit}>{account ? "Save account" : "Add account"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Add / edit a loan: informal (no EMI, amount owed) or scheduled (principal, rate, EMI). */
export function LoanDialog({ loan, accounts }: { loan?: Loan; accounts: string[] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(loan?.name ?? "");
  const [principal, setPrincipal] = useState(str(loan?.principal));
  const [owed, setOwed] = useState(str(loan?.informalOutstanding));
  const [rate, setRate] = useState(str(loan?.annualRate));
  const [emi, setEmi] = useState(loan?.emi ? String(loan.emi) : "");
  const [emiDay, setEmiDay] = useState(loan?.emiDay ? String(loan.emiDay) : "");
  const [startDate, setStartDate] = useState(loan?.startDate ?? "");
  const [debit, setDebit] = useState(loan?.debitAccount ?? "");
  const [fee, setFee] = useState(str(loan?.foreclosureFeePct));
  const [pending, start] = useTransition();
  const scheduled = Number(emi) > 0;
  const submit = () => start(async () => {
    const p = Number(principal) || (scheduled ? 0 : Number(owed) || 0);
    const r = await saveLoan({
      id: loan?.id ?? `l-${Date.now().toString(36)}`, name, principal: p, annualRate: Number(rate) || 0, emi: Number(emi) || 0, emiDay: Number(emiDay) || 0,
      startDate, debitAccount: debit, foreclosureFeePct: Number(fee) || 0, paidInstallments: loan?.paidInstallments ?? [], informalOutstanding: scheduled ? undefined : numOrU(owed) ?? p,
    });
    if (r.ok) { toast.success(loan ? "Loan saved" : "Loan added"); setOpen(false); } else toast.error(r.error);
  });
  const remove = () => start(async () => {
    if (!loan || !confirm(`Delete “${loan.name}”?`)) return;
    const r = await deleteLoan(loan.id);
    if (r.ok) { toast.success("Deleted"); setOpen(false); } else toast.error(r.error);
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {loan
          ? <Button variant="ghost" size="icon-sm" aria-label="Edit"><Pencil className="size-3.5" strokeWidth={1.5} /></Button>
          : <Button variant="outline" className="h-9"><Plus className="size-4" /> Loan</Button>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{loan ? "Edit loan" : "New loan"}</DialogTitle>
          <DialogDescription>Leave EMI empty for an informal loan (family, friends) and type what is still owed. With an EMI the app builds a reducing-balance schedule.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <F label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} /></F>
          <div className="grid grid-cols-2 gap-3">
            <F label="Principal ₹"><Input inputMode="decimal" className="font-mono" value={principal} onChange={(e) => setPrincipal(e.target.value)} placeholder="0" /></F>
            <F label="Still owed ₹"><Input inputMode="decimal" className="font-mono" value={owed} onChange={(e) => setOwed(e.target.value)} disabled={scheduled} placeholder={scheduled ? "from schedule" : "0"} /></F>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <F label="EMI ₹"><Input inputMode="decimal" className="font-mono" value={emi} onChange={(e) => setEmi(e.target.value)} placeholder="—" /></F>
            <F label="EMI day"><Input inputMode="numeric" className="font-mono" value={emiDay} onChange={(e) => setEmiDay(e.target.value)} placeholder="—" /></F>
            <F label="Rate %"><Input inputMode="decimal" className="font-mono" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="0" /></F>
          </div>
          {scheduled && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <F label="First EMI date"><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></F>
                <F label="Foreclosure fee %"><Input inputMode="decimal" className="font-mono" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="0" /></F>
              </div>
              <F label="Debit account"><Select value={debit || undefined} onValueChange={setDebit}><SelectTrigger className="w-full"><SelectValue placeholder="Select" /></SelectTrigger><SelectContent>{accounts.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent></Select></F>
            </>
          )}
          <div className="flex gap-2">
            {loan && <Button variant="outline" className="h-10" disabled={pending} onClick={remove} aria-label="Delete loan"><Trash2 className="size-4" strokeWidth={1.5} /></Button>}
            <Button className="h-10 flex-1" disabled={pending || !name.trim()} onClick={submit}>{loan ? "Save loan" : "Add loan"}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
