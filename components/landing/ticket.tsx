import { ReceiptShell } from "@/components/app/receipt-shell";
import { cn } from "@/lib/utils";

/**
 * Landing showcase: a monthly "ticket" in the app's receipt style (notched edges, tear line, barcode).
 * EVERY number here is invented sample data (same set as the dashboard preview). Nothing is read from the database.
 */
const LINES: [string, string, string?][] = [
  ["Income", "₹1,48,000", "text-emerald-700 dark:text-positive"],
  ["Spent", "₹62,410"],
  ["Card dues paid", "₹14,200"],
  ["Loan EMI", "₹9,850"],
];
const TOP = [
  ["🏠", "Rent", "₹18,000"],
  ["🛒", "Groceries", "₹8,640"],
  ["🚇", "Transport", "₹2,310"],
];

export function MonthlyTicket({ className }: { className?: string }) {
  return (
    <ReceiptShell className={cn("w-full max-w-sm px-6 text-left", className)}>
      <div className="flex items-center justify-between">
        <span className="label-mono">Finance Pro</span>
        <span className="label-mono">Monthly receipt</span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="label-mono">Statement</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">October 2026</p>
        </div>
        <span className="rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Sample</span>
      </div>

      <div className="mt-5 border-t border-dashed pt-3">
        {LINES.map(([k, v, tone]) => (
          <div key={k} className="flex justify-between py-1.5 text-sm">
            <span className="text-muted-foreground">{k}</span>
            <span className={cn("num font-mono", tone)}>{v}</span>
          </div>
        ))}
        <div className="mt-2 flex items-baseline justify-between border-t border-dashed pt-3">
          <span className="font-semibold">Saved</span>
          <span className="num font-mono text-lg font-semibold">₹85,590 <span className="text-xs font-normal text-muted-foreground">· 58%</span></span>
        </div>
        <p className="num mt-1 text-right font-mono text-[11px] text-muted-foreground">≈ €878.75 at €1 = ₹97.40</p>
      </div>

      <div className="mt-4 border-t border-dashed pt-3">
        <p className="label-mono mb-2">Top spends</p>
        {TOP.map(([e, k, v]) => (
          <div key={k} className="flex justify-between py-1 text-sm">
            <span><span aria-hidden className="mr-2">{e}</span>{k}</span>
            <span className="num font-mono text-muted-foreground">{v}</span>
          </div>
        ))}
      </div>

      <div className="tear -mx-6 mt-5 px-6 pt-4">
        <div className="flex justify-between font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          <span>Net worth</span><span className="num text-foreground">₹8,42,300</span>
        </div>
        <div className="barcode mt-4" aria-hidden />
        <div className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          <span>FP-2610</span><span>0042-7718</span>
        </div>
      </div>
    </ReceiptShell>
  );
}
