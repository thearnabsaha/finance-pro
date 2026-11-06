import { cn } from "@/lib/utils";

/**
 * Product preview for the landing page, built from plain markup in the app's receipt style.
 * EVERY number here is invented sample data. Nothing is read from the database.
 */
const STATS = [
  { label: "Income", inr: "₹1,48,000", eur: "€1,519.51", tone: "text-emerald-700 dark:text-positive" },
  { label: "Expense", inr: "₹62,410", eur: "€640.76", tone: "" },
  { label: "Net worth", inr: "₹8,42,300", eur: "€8,647.84", tone: "" },
  { label: "Total debt", inr: "₹2,10,000", eur: "€2,156.06", tone: "text-destructive" },
];
const BARS = [42, 58, 47, 71, 54, 63, 49, 77, 60, 68, 52, 64];
const ENTRIES = [
  { e: "🛒", name: "Groceries · BigBasket", acct: "Demo Bank", amt: "₹2,340" },
  { e: "☕", name: "Coffee with Sam", acct: "Demo Card", amt: "₹420" },
  { e: "🏠", name: "Rent · November", acct: "Demo Bank", amt: "₹18,000" },
  { e: "🚇", name: "Metro top-up", acct: "Demo Wallet", amt: "₹500" },
];
const BUDGETS = [
  { name: "Food", used: 68 },
  { name: "Transport", used: 41 },
  { name: "Shopping", used: 92 },
];

function Line({ className }: { className?: string }) {
  return <div className={cn("border-t border-dashed", className)} />;
}

export function DashboardMock() {
  return (
    <div className="lp-frame overflow-hidden rounded-2xl border bg-card text-left shadow-[0_30px_80px_-30px_rgb(0_0_0/0.35)] dark:shadow-[0_30px_80px_-30px_rgb(0_0_0/0.9)]">
      {/* window bar */}
      <div className="flex items-center gap-3 border-b px-4 py-2.5">
        <div className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
          <span className="size-2.5 rounded-full bg-foreground/15" />
        </div>
        <div className="mx-auto hidden rounded-md border bg-background px-3 py-0.5 font-mono text-[10px] text-muted-foreground sm:block">finance-pro · dashboard</div>
        <span className="ml-auto rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest text-muted-foreground sm:ml-0">Sample data</span>
      </div>

      <div className="p-4 sm:p-6">
        <p className="label-mono">Dashboard · November</p>
        <p className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Where did the money go?</p>

        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border/60 lg:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="bg-card px-3 py-3 sm:px-4">
              <p className="label-mono !text-[9.5px] sm:!text-[10px]">{s.label}</p>
              <p className={cn("num mt-1.5 font-mono text-base font-semibold sm:text-lg", s.tone)}>{s.inr}</p>
              <p className="num font-mono text-[11px] text-muted-foreground">{s.eur}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-[1.35fr_1fr]">
          <div className="rounded-lg border p-3 sm:p-4">
            <div className="flex items-center justify-between">
              <span className="label-mono">Spend · 12 months</span>
              <span className="font-mono text-[10px] text-muted-foreground">₹ / €</span>
            </div>
            <div className="mt-3 flex h-28 items-end gap-1.5 sm:h-32" aria-hidden>
              {BARS.map((h, i) => (
                <div key={i} className="lp-bar flex-1 rounded-t-[3px] bg-foreground/80 dark:bg-foreground/70" style={{ height: `${h}%`, animationDelay: `${300 + i * 45}ms`, opacity: i === BARS.length - 1 ? 1 : 0.35 + (i / BARS.length) * 0.5 }} />
              ))}
            </div>
            <Line className="mt-3" />
            <div className="mt-2 flex justify-between font-mono text-[10px] text-muted-foreground"><span>Dec</span><span>Nov</span></div>
          </div>

          <div className="rounded-lg border p-3 sm:p-4">
            <span className="label-mono">Budgets</span>
            <div className="mt-3 space-y-3">
              {BUDGETS.map((b) => (
                <div key={b.name}>
                  <div className="flex justify-between text-xs"><span>{b.name}</span><span className={cn("num font-mono text-muted-foreground", b.used > 90 && "text-destructive")}>{b.used}%</span></div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className={cn("lp-grow h-full rounded-full bg-foreground", b.used > 90 && "bg-destructive")} style={{ width: `${b.used}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 rounded-lg border">
          <div className="flex items-center justify-between px-3 pt-3 sm:px-4"><span className="label-mono">Receipt · latest</span><span className="label-mono">4 lines</span></div>
          <ul className="mt-2 divide-y divide-dashed">
            {ENTRIES.map((x) => (
              <li key={x.name} className="flex items-center gap-3 px-3 py-2.5 text-sm sm:px-4">
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-sm">{x.e}</span>
                <span className="min-w-0 flex-1"><span className="block truncate">{x.name}</span><span className="block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">{x.acct}</span></span>
                <span className="num font-mono font-medium">{x.amt}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/** Phone-sized quick-add receipt that floats over the dashboard on wide screens. Sample data. */
export function PhoneMock({ className }: { className?: string }) {
  return (
    <div className={cn("lp-float w-[230px] rounded-[2.2rem] border bg-background p-2 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.45)] dark:shadow-[0_40px_80px_-20px_rgb(0_0_0/0.95)]", className)}>
      <div className="overflow-hidden rounded-[1.75rem] border bg-card">
        <div className="mx-auto mt-2 h-5 w-20 rounded-full bg-foreground" aria-hidden />
        <div className="px-4 pb-5 pt-4">
          <p className="label-mono !text-[9px]">Quick add</p>
          <div className="mt-2 rounded-lg border bg-background px-3 py-2 font-mono text-[11px]">450 lunch demo card<span className="lp-caret ml-0.5 inline-block h-3 w-px translate-y-0.5 bg-foreground" /></div>
          <div className="mt-3 space-y-1.5 font-mono text-[11px]">
            <div className="flex justify-between"><span className="text-muted-foreground">Amount</span><span>₹450</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">In euros</span><span>€4.62</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Category</span><span>Food</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Account</span><span>Demo Card</span></div>
          </div>
          <div className="mt-3 border-t border-dashed pt-3">
            <div className="rounded-lg bg-primary py-2 text-center text-[11px] font-medium text-primary-foreground">Add expense</div>
          </div>
          <p className="mt-3 text-center font-mono text-[9px] uppercase tracking-widest text-muted-foreground">Sample · not real</p>
        </div>
      </div>
    </div>
  );
}
