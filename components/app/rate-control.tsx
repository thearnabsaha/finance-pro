"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setRate } from "@/app/actions";

export function RateControl({ rate, source }: { rate: number; source: string }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(rate));
  const [pending, start] = useTransition();

  const save = (r: number, src: string) =>
    start(async () => {
      const res = await setRate(r, src);
      if (res.ok) {
        toast.success(`Rate set: €1 = ₹${r}`);
        setOpen(false);
      } else toast.error(res.error);
    });

  const fetchLive = () =>
    start(async () => {
      const res = await fetch("/api/rate");
      const j = (await res.json()) as { rate?: number; error?: string };
      if (j.rate) {
        setValue(String(j.rate));
        const r = await setRate(j.rate, "open.er-api.com");
        if (r.ok) toast.success(`Live rate: €1 = ₹${j.rate}`);
      } else toast.error(j.error ?? "Could not fetch rate");
    });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setValue(String(rate)); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="shrink-0 whitespace-nowrap font-mono text-[11px] tracking-wider" title={`Source: ${source}`}>
          €1 = ₹{rate || "…"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Exchange rate</DialogTitle>
          <DialogDescription>EUR = INR ÷ rate. Source now: {source}.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="rate">INR per EUR</Label>
          <Input id="rate" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className="font-mono" />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={fetchLive} disabled={pending}>
            <RefreshCw className="size-3.5" strokeWidth={1.5} /> Fetch live
          </Button>
          <Button onClick={() => save(Number(value), "manual")} disabled={pending || !(Number(value) > 0)}>Save rate</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
