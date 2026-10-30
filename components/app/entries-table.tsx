"use client";
import { fmtDate } from "@/lib/month";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Pencil, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORY_EMOJI } from "@/lib/categories";
import { fmtEur, fmtInr, fmt } from "@/lib/money";
import type { Entry, EntryKind } from "@/lib/types";
import { deleteEntry } from "@/app/actions";
import { EntryDialog, type AccountOption } from "./entry-form";

export type EntryRow = Entry & { inr: number; eur: number; currency: "INR" | "EUR"; dayRate?: number; rateFallback?: boolean };
const ALL = "__all";

function Filter({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: string[]; label: string }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger size="sm" className="min-w-[130px]" aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All {label.toLowerCase()}</SelectItem>
        {options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

export function EntriesTable({ kind, rows, accounts, rate }: { kind: EntryKind; rows: EntryRow[]; accounts: AccountOption[]; rate: number }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(ALL);
  const [country, setCountry] = useState(ALL);
  const [acct, setAcct] = useState(ALL);
  const [pending, start] = useTransition();
  const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort();

  const filtered = useMemo(() => rows.filter((r) =>
    (cat === ALL || r.category === cat) && (country === ALL || r.country === country) && (acct === ALL || r.paidFromAccount === acct) &&
    (!q || `${r.name} ${r.details} ${r.note} ${r.subCategory}`.toLowerCase().includes(q.toLowerCase()))), [rows, cat, country, acct, q]);
  const totInr = filtered.reduce((a, r) => a + r.inr, 0);
  const totEur = filtered.reduce((a, r) => a + r.eur, 0);

  const remove = (r: EntryRow) =>
    start(async () => {
      if (!confirm(`Delete "${r.name}" (${fmt(r.amount, r.currency)})?`)) return;
      const res = await deleteEntry(kind, r.id);
      if (res.ok) toast.success("Deleted");
      else toast.error(res.error);
    });

  return (
    <div className="rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b p-3">
        <div className="relative min-w-[180px] flex-1">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, note…" className="h-7 pl-8" />
        </div>
        <Filter label="Categories" value={cat} onChange={setCat} options={uniq(rows.map((r) => r.category))} />
        <Filter label="Countries" value={country} onChange={setCountry} options={["India", "Germany"]} />
        <Filter label="Accounts" value={acct} onChange={setAcct} options={uniq(rows.map((r) => r.paidFromAccount))} />
      </div>
      <Table>
        <TableHeader className="sticky top-0 bg-card">
          <TableRow className="label-mono">
            <TableHead>Date</TableHead>
            <TableHead>Name</TableHead>
            <TableHead className="hidden md:table-cell">Category</TableHead>
            <TableHead className="hidden lg:table-cell">{kind === "expense" ? "Paid from" : "Into"}</TableHead>
            <TableHead className="hidden sm:table-cell text-right">Original</TableHead>
            <TableHead className="text-right">₹ / €</TableHead>
            <TableHead className="w-[72px]" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.length === 0 && (
            <TableRow><TableCell colSpan={7} className="py-10 text-center font-mono text-xs uppercase tracking-widest text-muted-foreground">₹0 · 0 items · nothing here</TableCell></TableRow>
          )}
          {filtered.map((r) => (
            <TableRow key={r.id} className="hover:bg-muted/60">
              <TableCell className="font-mono text-xs whitespace-nowrap text-muted-foreground">{fmtDate(r.date, "dd MMM")}</TableCell>
              <TableCell className="max-w-[220px]">
                <div className="truncate font-medium">{r.name}</div>
                <div className="truncate font-mono text-[11px] text-muted-foreground md:hidden">{r.category}{r.subCategory && ` · ${r.subCategory}`}</div>
                {(r.details || r.note) && <div className="hidden truncate text-xs text-muted-foreground md:block">{[r.details, r.note].filter(Boolean).join(" · ")}</div>}
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <span className="mr-1">{CATEGORY_EMOJI[r.category] ?? "•"}</span>{r.category}
                {r.subCategory && <span className="text-muted-foreground"> · {r.subCategory}</span>}
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                <Badge variant="outline" className="font-mono text-[10px] uppercase">{r.paidFromType}</Badge> <span className="text-sm">{r.paidFromAccount}</span>
              </TableCell>
              <TableCell className="hidden sm:table-cell text-right font-mono text-xs">{fmt(r.amount, r.currency)}<div className="text-[10px] text-muted-foreground">{r.country}</div></TableCell>
              <TableCell className="num text-right" title={r.currency === "EUR" ? `€ amount; ₹ at the current rate ₹${rate.toFixed(2)}/€` : r.rateFallback ? `No ECB rate for ${r.date} yet: € at the current rate ₹${rate.toFixed(2)}/€` : `€ at the ECB rate of ${r.date}: ₹${(r.dayRate ?? rate).toFixed(2)}/€`}><div className="font-semibold"><span className="ccy-inr">{fmtInr(r.inr)}</span><span className="ccy-eur">{fmtEur(r.eur)}</span></div><div className="font-mono text-[11px] text-muted-foreground"><span className="ccy-inr">{fmtEur(r.eur)}</span><span className="ccy-eur">{fmtInr(r.inr)}</span></div></TableCell>
              <TableCell>
                <div className="flex justify-end gap-0.5">
                  <EntryDialog kind={kind} accounts={accounts} rate={rate} entry={r}>
                    <Button variant="ghost" size="icon-sm" aria-label="Edit"><Pencil className="size-3.5" strokeWidth={1.5} /></Button>
                  </EntryDialog>
                  <Button variant="ghost" size="icon-sm" aria-label="Delete" disabled={pending} onClick={() => remove(r)}><Trash2 className="size-3.5" strokeWidth={1.5} /></Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={2} className="label-mono">Total · {filtered.length} items</TableCell>
            <TableCell className="hidden md:table-cell" />
            <TableCell className="hidden lg:table-cell" />
            <TableCell className="hidden sm:table-cell" />
            <TableCell className="num text-right" title="€ total = sum of each entry at its own day's rate"><div className="font-semibold"><span className="ccy-inr">{fmtInr(totInr)}</span><span className="ccy-eur">{fmtEur(totEur)}</span></div><div className="font-mono text-[11px] text-muted-foreground"><span className="ccy-inr">{fmtEur(totEur)}</span><span className="ccy-eur">{fmtInr(totInr)}</span></div></TableCell>
            <TableCell />
          </TableRow>
        </TableFooter>
      </Table>
    </div>
  );
}
