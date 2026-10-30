"use client";
import { useState, useTransition } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { categoriesFor } from "@/lib/categories";
import { currencyOf, fmtEur, fmtInr } from "@/lib/money";
import type { AccountType, Country, Currency, Entry, EntryKind, PaidFromType } from "@/lib/types";
import { saveEntry, saveSplitBill } from "@/app/actions";

export type AccountOption = { name: string; type: AccountType; source?: string };

const typeMatches = (t: PaidFromType, a: AccountType) =>
  t === "Credit card" ? a === "card" : t === "Cash" ? a === "cash" : !["card", "cash"].includes(a);

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`grid gap-1.5 ${className ?? ""}`}>
      <Label className="label-mono">{label}</Label>
      {children}
    </div>
  );
}

function Pick({ value, onChange, options, placeholder }: { value: string; onChange: (v: string) => void; options: string[]; placeholder?: string }) {
  return (
    <Select value={value || undefined} onValueChange={onChange}>
      <SelectTrigger className="w-full"><SelectValue placeholder={placeholder ?? "Select"} /></SelectTrigger>
      <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
    </Select>
  );
}

function Form({ kind, accounts, rate, entry, onDone }: { kind: EntryKind; accounts: AccountOption[]; rate: number; entry?: Entry; onDone: () => void }) {
  const cats = categoriesFor(kind);
  const [date, setDate] = useState(entry?.date ?? format(new Date(), "yyyy-MM-dd"));
  const [category, setCategory] = useState(entry?.category ?? "");
  const [sub, setSub] = useState(entry?.subCategory ?? "");
  const [name, setName] = useState(entry?.name ?? "");
  const [details, setDetails] = useState(entry?.details ?? "");
  const [note, setNote] = useState(entry?.note ?? "");
  const [country, setCountry] = useState<Country>(entry?.country ?? "India");
  const [entryCur, setEntryCur] = useState<Currency>(entry ? currencyOf(entry.country) : "INR");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [ptype, setPtype] = useState<PaidFromType>(entry?.paidFromType ?? "Bank");
  const [account, setAccount] = useState(entry?.paidFromAccount ?? "");
  const [split, setSplit] = useState(false);
  const [share, setShare] = useState("");
  const [friend, setFriend] = useState("");
  const [receiveInto, setReceiveInto] = useState(accounts.find((a) => a.type === "bank")?.name ?? "");
  const [pending, start] = useTransition();

  const n = Number(amount) || 0;
  const inr = entryCur === "INR" ? n : n * rate;
  const eur = entryCur === "EUR" ? n : n / rate;
  const stored = currencyOf(country) === "INR" ? inr : eur; // the sheet stores the amount in the country's currency
  const subs = cats[category] ?? [];
  const acctOptions = accounts.filter((a) => a.source !== "networth" && typeMatches(ptype, a.type)).map((a) => a.name);

  const submit = () =>
    start(async () => {
      const payload = { date, category, subCategory: sub, name: name || sub || category, details, note, country, amount: Math.round(stored * 100) / 100, paidFromType: ptype, paidFromAccount: account };
      const res = split && kind === "expense" && !entry
        ? await saveSplitBill(payload, entryCur === currencyOf(country) ? Number(share) : currencyOf(country) === "INR" ? Number(share) * rate : Number(share) / rate, friend, receiveInto)
        : await saveEntry(kind, payload, entry?.id);
      if (res.ok) {
        toast.success(entry ? "Entry updated" : split ? "Split bill logged (expense + payback income)" : `${kind === "expense" ? "Expense" : "Income"} added`);
        onDone();
      } else toast.error(res.error);
    });

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Country">
          <Pick value={country} onChange={(v) => { setCountry(v as Country); setEntryCur(v === "Germany" ? "EUR" : "INR"); }} options={["India", "Germany"]} />
        </Field>
        <Field label="Category">
          <Pick value={category} onChange={(v) => { setCategory(v); setSub(cats[v]?.[0] ?? ""); }} options={Object.keys(cats)} />
        </Field>
        <Field label="Sub-category">
          {subs.length ? <Pick value={sub} onChange={setSub} options={subs} /> : <Input disabled placeholder="—" />}
        </Field>
      </div>
      <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "expense" ? "e.g. Swiggy biryani" : "e.g. Course sales"} /></Field>
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <Field label={`Amount (${entryCur === "INR" ? "₹" : "€"})`}>
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="font-mono" placeholder="0" />
        </Field>
        <div className="flex rounded-lg border p-0.5">
          {(["INR", "EUR"] as const).map((c) => (
            <button key={c} type="button" onClick={() => setEntryCur(c)} className={`rounded-md px-3 py-1 font-mono text-xs ${entryCur === c ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {c === "INR" ? "₹" : "€"}
            </button>
          ))}
        </div>
      </div>
      <p className="-mt-2 font-mono text-[11px] text-muted-foreground">= {fmtInr(inr)} · {fmtEur(eur)} · saved as {currencyOf(country) === "INR" ? fmtInr(stored) : fmtEur(stored)} ({country})</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label={kind === "expense" ? "Paid from type" : "Received as"}>
          <Pick value={ptype} onChange={(v) => { setPtype(v as PaidFromType); setAccount(""); }} options={kind === "expense" ? ["Bank", "Cash", "Credit card"] : ["Bank", "Cash"]} />
        </Field>
        <Field label={kind === "expense" ? "Paid from account" : "Received into"}>
          <Pick value={account} onChange={setAccount} options={acctOptions} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Details (optional)"><Input value={details} onChange={(e) => setDetails(e.target.value)} /></Field>
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="card alert id…" /></Field>
      </div>
      {kind === "expense" && !entry && (
        <div className="rounded-xl border border-dashed p-3">
          <label className="flex items-center justify-between text-sm">
            <span><span className="font-medium">Split bill</span> <span className="text-muted-foreground">· log full charge + friend&apos;s payback as income</span></span>
            <Switch checked={split} onCheckedChange={setSplit} />
          </label>
          {split && (
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Field label={`Their share (${entryCur === "INR" ? "₹" : "€"})`}><Input inputMode="decimal" value={share} onChange={(e) => setShare(e.target.value)} className="font-mono" placeholder={n ? String(Math.round(n / 2)) : "0"} /></Field>
              <Field label="Friend"><Input value={friend} onChange={(e) => setFriend(e.target.value)} placeholder="Name" /></Field>
              <Field label="Payback into"><Pick value={receiveInto} onChange={setReceiveInto} options={accounts.filter((a) => a.type === "bank" && a.source !== "networth").map((a) => a.name)} /></Field>
            </div>
          )}
        </div>
      )}
      <Button size="lg" className="h-11 active:translate-y-px" disabled={pending || !category || !account || !(n > 0)} onClick={submit}>
        {pending ? "Saving…" : entry ? "Save changes" : `Add ${kind}`}
      </Button>
    </div>
  );
}

export function EntryDialog({ kind, accounts, rate, entry, children }: { kind: EntryKind; accounts: AccountOption[]; rate: number; entry?: Entry; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{entry ? "Edit" : "Add"} {kind}</DialogTitle>
          <DialogDescription className="label-mono">Receipt · {kind === "expense" ? "Expense log" : "Income log"}</DialogDescription>
        </DialogHeader>
        {open && <Form kind={kind} accounts={accounts} rate={rate} entry={entry} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
