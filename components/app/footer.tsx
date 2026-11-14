import Link from "next/link";
import { ReceiptShell } from "./receipt-shell";

export function Footer({ mode, rate }: { mode: "demo" | "db"; rate: number }) {
  return (
    <footer className="mt-auto px-4 pt-20 pb-8">
      <ReceiptShell className="mx-auto max-w-md px-6 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        <div className="flex justify-between"><span>ledger. · receipt</span><span>{new Date().getFullYear()}</span></div>
        <div className="mt-3 border-t border-dashed pt-3 leading-6">
          <div className="flex justify-between"><span>Data source</span><span className="text-foreground">{mode === "db" ? "Postgres (Neon)" : "Demo (fake)"}</span></div>
          <div className="flex justify-between"><span>FX €1</span><span className="text-foreground">₹{rate}</span></div>
          <div className="flex justify-between"><span>AI apps (MCP)</span><Link prefetch={false} className="text-foreground underline-offset-4 hover:underline" href="/connect">Connect your AI</Link></div>
          <div className="flex justify-between"><span>Export</span><span className="space-x-2"><Link prefetch={false} className="underline-offset-4 hover:underline" href="/api/export?kind=expense">Expenses</Link><Link prefetch={false} className="underline-offset-4 hover:underline" href="/api/export?kind=income">Income</Link><Link prefetch={false} className="underline-offset-4 hover:underline" href="/api/export?kind=transfers">Transfers</Link></span></div>
        </div>
        <div className="barcode mt-4" aria-hidden />
      </ReceiptShell>
    </footer>
  );
}
