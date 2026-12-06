import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { revalidatePath, revalidateTag } from "next/cache";
import { DATA_TAG } from "../repo/postgres";
import { format } from "date-fns";
import { getRepo } from "../repo";
import { loadFinance, type Row } from "../finance";
import { currentMonth, monthOf } from "../month";
import { currencyOf, fmtEur, fmtInr } from "../money";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../categories";
import { outstanding, schedule, foreclosure } from "../loan";
import { parseQuickAdd } from "../quick-add";
import { entrySchema, kindSchema, splitBill, storeRate, transferSchema } from "../service";
import type { Account, EntryInput, Loan } from "../types";

// ---------- formatting helpers ----------
type Cell = string | number;
function table(head: string[], rows: Cell[][]) {
  if (!rows.length) return "_(none)_";
  const esc = (c: Cell) => String(c).replace(/\|/g, "\\|").replace(/\n/g, " ");
  return [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.map(esc).join(" | ")} |`)].join("\n");
}
const both = (inr: number, rate: number) => `${fmtInr(inr)} / ${fmtEur(inr / rate)}`;
const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const json = (title: string, data: unknown) => text(`${title}\n\n\`\`\`json\n${JSON.stringify(data, null, 1)}\n\`\`\``);
const err = (e: unknown) => ({
  isError: true,
  ...text(`Error: ${e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ") : (e as Error)?.message ?? String(e)}`),
});
const changed = () => {
  try {
    revalidatePath("/", "layout");
  } catch {
    /* outside a request scope */
  }
};
function wrap<A>(fn: (a: A) => Promise<ReturnType<typeof text>>) {
  return async (a: A) => {
    try {
      return await fn(a);
    } catch (e) {
      return err(e);
    }
  };
}

const month = z.string().regex(/^\d{4}-\d{2}$/).optional().describe("yyyy-MM, defaults to the current month");
const entryFields = {
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("yyyy-MM-dd, defaults to today"),
  category: z.string().describe("Category, see list_categories"),
  subCategory: z.string().optional(),
  name: z.string().describe("Short name, e.g. 'Swiggy dinner'"),
  details: z.string().optional(),
  note: z.string().optional(),
  country: z.enum(["India", "Germany"]),
  amount: z.number().positive(),
  currency: z.enum(["INR", "EUR"]).optional().describe("Currency of `amount`; converted to the country's currency if different"),
  paidFromType: z.enum(["Bank", "Cash", "Credit card"]),
  paidFromAccount: z.string().describe("Exact account name, see get_balances"),
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { amount: _amount, ...splitFields } = entryFields;
type EntryArgs = { [K in keyof typeof entryFields]: z.infer<(typeof entryFields)[K]> };

async function rate() {
  return (await loadFinance(currentMonth())).rate;
}
async function toEntry(a: EntryArgs): Promise<EntryInput> {
  const target = currencyOf(a.country);
  let amount = a.amount;
  if (a.currency && a.currency !== target) {
    const r = await rate();
    amount = Math.round((a.currency === "INR" ? amount / r : amount * r) * 100) / 100;
  }
  return entrySchema.parse({ ...a, amount, date: a.date ?? format(new Date(), "yyyy-MM-dd") });
}
const entryRows = (rows: Row[], rate: number) =>
  rows.map((e) => [e.id, e.date, e.category, e.subCategory || "", e.name, e.country, `${e.amount} ${e.currency}`, fmtInr(e.inr), fmtEur(e.inr / rate), `${e.paidFromType}: ${e.paidFromAccount}`, e.note || ""]);
const ENTRY_HEAD = ["id", "date", "category", "sub", "name", "country", "amount", "₹", "€", "paid from", "note"];

export function buildServer() {
  const server = new McpServer({ name: "finance-pro", version: "1.0.0" }, { instructions: "Arnab's ₹/€ finance tracker (Finance Pro, Postgres-backed). Amounts are shown in INR and EUR. Use list_categories and get_balances for valid category and account names before adding entries." });
  const repo = () => getRepo();

  // Tool annotations (MCP spec) so clients like ChatGPT and Claude skip confirmation for reads and warn on deletes.
  const READ = /^(get_|list_)|^loan_payoff$/;
  const reg = server.registerTool.bind(server) as (...a: unknown[]) => unknown;
  (server as unknown as { registerTool: (...a: unknown[]) => unknown }).registerTool = (name: unknown, config: unknown, cb: unknown) => {
    const n = String(name);
    const annotations = READ.test(n)
      ? { readOnlyHint: true, openWorldHint: false }
      : { readOnlyHint: false, destructiveHint: n.startsWith("delete_"), idempotentHint: n.startsWith("set_") || n === "refresh_data", openWorldHint: false };
    return reg(name, { ...(config as object), annotations: { ...annotations, ...((config as { annotations?: object }).annotations ?? {}) } }, cb);
  };

  server.registerTool("get_dashboard", { description: "Monthly summary: income, expenses (with and without loan EMIs), net worth, debt, top categories (including loan EMIs, matching the Expenses total), reminders.", inputSchema: { month } }, wrap(async ({ month: m }) => {
    const f = await loadFinance(m ?? currentMonth());
    const r = f.rate;
    return text([
      `## Dashboard ${f.month} (rate ₹${r}/€, ${f.mode} mode)`,
      table(["metric", "INR / EUR"], [
        ["Income", both(f.totals.incInr, r)], ["Expenses", both(f.totals.expInr, r)], ["Expense except loan", both(f.totals.expInr - f.totals.loanInr, r)], ["Fixed expense", both(f.totals.fixedInr, r)], ["Saved", both(f.totals.incInr - f.totals.expInr, r)],
        ["Net worth", both(f.pos.netWorth, r)], ["Net worth ex-blocked", both(f.pos.netWorthExBlocked, r)], ["Total debt", both(f.pos.debt, r)],
      ]),
      "### Expenses by category", table(["category", "₹", "€"], f.expByCatAll.map((c) => [c.name, fmtInr(c.inr), fmtEur(c.eur)])),
      "### Reminders", table(["level", "title", "detail"], f.reminders.map((x) => [x.level, x.title, x.detail])),
    ].join("\n\n"));
  }));

  server.registerTool("list_expenses", { description: "List expense entries for a month (newest first).", inputSchema: { month, category: z.string().optional(), limit: z.number().int().min(1).max(500).optional().describe("default 50") } }, wrap(async ({ month: m, category, limit }) => {
    const f = await loadFinance(m ?? currentMonth());
    const rows = f.mExp.filter((e) => !category || e.category.toLowerCase() === category.toLowerCase()).slice(0, limit ?? 50);
    const tot = rows.reduce((a, e) => a + e.inr, 0);
    return text(`## Expenses ${f.month}${category ? ` · ${category}` : ""} (${rows.length}) · total ${both(tot, f.rate)}\n\n${table(ENTRY_HEAD, entryRows(rows, f.rate))}`);
  }));

  server.registerTool("list_income", { description: "List income entries for a month.", inputSchema: { month, limit: z.number().int().min(1).max(500).optional() } }, wrap(async ({ month: m, limit }) => {
    const f = await loadFinance(m ?? currentMonth());
    const rows = f.mInc.slice(0, limit ?? 100);
    return text(`## Income ${f.month} (${rows.length}) · total ${both(f.totals.incInr, f.rate)}\n\n${table(ENTRY_HEAD, entryRows(rows, f.rate))}`);
  }));

  server.registerTool("add_expense", { description: "Add one expense. Amount is in the country's currency (India ₹, Germany €) unless `currency` says otherwise.", inputSchema: entryFields }, wrap(async (a: EntryArgs) => {
    const e = await toEntry(a);
    await repo().addEntry("expense", e);
    changed();
    return json("Expense added.", e);
  }));

  server.registerTool("add_income", { description: "Add one income entry (paidFromAccount = account it was received into).", inputSchema: entryFields }, wrap(async (a: EntryArgs) => {
    const e = await toEntry(a);
    await repo().addEntry("income", e);
    changed();
    return json("Income added.", e);
  }));

  server.registerTool("add_split_bill", {
    description: "Split bill: logs the FULL charge as an expense and the friend's payback (totalAmount - myShare) as 'Split payback' income into a bank account.",
    inputSchema: { ...splitFields, totalAmount: z.number().positive(), myShare: z.number().min(0), friendName: z.string(), receiveInto: z.string().optional().describe("Bank account receiving the payback; defaults to the first bank account") },
  }, wrap(async (a: Omit<EntryArgs, "amount"> & { totalAmount: number; myShare: number; friendName: string; receiveInto?: string }) => {
    if (a.myShare >= a.totalAmount) throw new Error("myShare must be less than totalAmount");
    const e = await toEntry({ ...a, amount: a.totalAmount });
    const ratio = e.amount / a.totalAmount;
    const friendShare = Math.round((a.totalAmount - a.myShare) * ratio * 100) / 100;
    const into = a.receiveInto ?? (await repo().listAccounts()).find((x) => x.type === "bank")?.name ?? "Bank";
    await splitBill(e, friendShare, a.friendName, into);
    changed();
    return json("Split bill logged.", { expense: e, payback: { from: a.friendName, amount: friendShare, into } });
  }));

  server.registerTool("quick_add", { description: "Parse free text like '450 swiggy food', '€12 doner', '1200 uber card' and add it as an expense. Set dryRun to only preview.", inputSchema: { text: z.string().min(1), dryRun: z.boolean().optional() } }, wrap(async ({ text: t, dryRun }) => {
    const accts = await repo().listAccounts();
    const res = parseQuickAdd(t, {
      bank: accts.find((a) => a.type === "bank")?.name ?? "Bank",
      card: accts.find((a) => a.type === "card")?.name ?? "Card",
      germanyAccount: accts.find((a) => a.currency === "EUR")?.name ?? accts[0]?.name ?? "Bank",
    });
    if (!res.ok || !res.entry) throw new Error(res.error ?? "Could not parse");
    const e = entrySchema.parse(res.entry);
    if (!dryRun) {
      await repo().addEntry("expense", e);
      changed();
    }
    return json(dryRun ? "Parsed (not saved):" : "Expense added from text:", e);
  }));

  server.registerTool("update_entry", { description: "Replace an entry by kind + id (id from list_expenses/list_income). Provide all fields.", inputSchema: { kind: kindSchema, id: z.string(), ...entryFields } }, wrap(async (a: EntryArgs & { kind: "expense" | "income"; id: string }) => {
    const e = await toEntry(a);
    await repo().updateEntry(a.kind, a.id, e);
    changed();
    return json(`Updated ${a.kind} ${a.id}.`, e);
  }));

  server.registerTool("delete_entry", { description: "Delete an entry by kind + id.", inputSchema: { kind: kindSchema, id: z.string() } }, wrap(async ({ kind, id }) => {
    await repo().deleteEntry(kind, id);
    changed();
    return text(`Deleted ${kind} ${id}.`);
  }));

  server.registerTool("get_balances", { description: "Live account balances and card dues (computed from opening balances + logs + transfers).", inputSchema: {} }, wrap(async () => {
    const f = await loadFinance(currentMonth());
    return text(`## Balances (rate ₹${f.rate}/€)\n\n${table(["account", "type", "₹", "€", "limit", "due day"], f.balances.map((b) => [b.account.name, b.account.type, fmtInr(b.inr), fmtEur(b.eur), b.account.limit ? fmtInr(b.account.limit) : "", b.account.dueDay ?? ""]))}`);
  }));

  server.registerTool("get_net_worth", { description: "Assets, debt and net worth for a month end, plus history.", inputSchema: { month } }, wrap(async ({ month: m }) => {
    const f = await loadFinance(m ?? currentMonth());
    const p = f.pos, r = f.rate;
    return text([
      `## Net worth ${f.month}`,
      table(["item", "INR / EUR"], [["Assets", both(p.assets, r)], ["of which blocked (Expatrio)", both(p.blocked, r)], ["Card dues", both(p.cardDues, r)], ["Loans", both(p.loanDebt, r)], ["Net worth", both(p.netWorth, r)], ["Net worth ex-blocked", both(p.netWorthExBlocked, r)]]),
      "### History", table(["month", "income ₹", "expenses ₹", "net worth ₹", "net worth €"], f.history.map((h) => [h.month, fmtInr(h.income), fmtInr(h.expenses), fmtInr(h.netWorth), fmtEur(h.netWorth / r)])),
    ].join("\n\n"));
  }));

  server.registerTool("list_transfers", { description: "Transfers between own accounts (optionally for one month).", inputSchema: { month } }, wrap(async ({ month: m }) => {
    const r = await rate();
    const list = (await repo().listTransfers()).filter((t) => !m || monthOf(t.date) === m);
    return text(table(["id", "date", "from", "to", "₹", "€", "note"], list.map((t) => [t.id, t.date, t.from, t.to, fmtInr(t.inr), fmtEur(t.inr / r), t.note])));
  }));

  server.registerTool("add_transfer", { description: "Move money between own accounts (also card bill payments, loan repayments). Amount in INR.", inputSchema: { date: z.string().optional(), from: z.string(), to: z.string(), inr: z.number().positive(), note: z.string().optional() } }, wrap(async (a) => {
    const t = transferSchema.parse({ ...a, date: a.date ?? format(new Date(), "yyyy-MM-dd") });
    await repo().addTransfer(t);
    changed();
    return json("Transfer added.", t);
  }));

  server.registerTool("get_budgets", { description: "Budget vs actual per category for a month (India ₹, Germany €).", inputSchema: { month } }, wrap(async ({ month: m }) => {
    const f = await loadFinance(m ?? currentMonth());
    return text(`## Budgets ${f.month}\n\n${table(["category", "India budget ₹", "India actual ₹", "Germany budget €", "Germany actual €", "total budget ₹", "total actual ₹", "used %"], f.budgetRows.map((b) => [b.category, fmtInr(b.india), fmtInr(b.actualIndia), fmtEur(b.germany), fmtEur(b.actualGermany), fmtInr(b.totalInr), fmtInr(b.actualInr), b.totalInr ? Math.round((b.actualInr / b.totalInr) * 100) : "—"]))}`);
  }));

  server.registerTool("set_budget", { description: "Set the monthly budget for a category (same every month).", inputSchema: { category: z.string(), india: z.number().min(0).describe("₹ per month"), germany: z.number().min(0).describe("€ per month") } }, wrap(async (b) => {
    await repo().setBudget(b);
    changed();
    return json("Budget saved.", b);
  }));

  server.registerTool("get_loans", { description: "Loans with outstanding amounts, next EMIs and total to be loan-free.", inputSchema: {} }, wrap(async () => {
    const r = await rate();
    const loans = await repo().listLoans();
    const rows = loans.map((l) => {
      const next = schedule(l).find((i) => !i.paid);
      return [l.id, l.name, `${l.annualRate}%`, l.emi ? fmtInr(l.emi) : "—", l.emiDay || "—", `${l.paidInstallments.length}/${schedule(l).length || "—"}`, next ? `${next.date} (#${next.n})` : "—", both(outstanding(l), r)];
    });
    const total = loans.reduce((a, l) => a + outstanding(l), 0);
    return text(`## Loans\n\n${table(["id", "name", "rate", "EMI", "day", "paid", "next EMI", "outstanding ₹/€"], rows)}\n\n**Total to be loan-free:** ${both(total, r)}`);
  }));

  server.registerTool("loan_payoff", {
    description: "Payoff calculator: foreclosure cost now (with fee) and/or effect of a one-off extra principal payment.",
    inputSchema: { loanId: z.string(), extraPayment: z.number().min(0).optional().describe("one-off prepayment in ₹"), afterInstallments: z.number().int().min(0).optional().describe("defaults to installments paid so far") },
  }, wrap(async ({ loanId, extraPayment, afterInstallments }) => {
    const r = await rate();
    const loan = (await repo().listLoans()).find((l) => l.id === loanId);
    if (!loan) throw new Error(`Unknown loan '${loanId}'`);
    const n = afterInstallments ?? loan.paidInstallments.length;
    const fc = foreclosure(loan, n);
    const out: Cell[][] = [["Principal left", both(fc.principalLeft, r)], [`Foreclosure fee (${loan.foreclosureFeePct}%)`, both(fc.fee, r)], ["Foreclose now: total", both(fc.total, r)], ["Remaining EMIs if not foreclosed", both(fc.remainingEmis, r)], ["Saved by foreclosing", both(fc.saved, r)]];
    if (extraPayment && loan.emi) {
      const left = Math.max(0, fc.principalLeft - extraPayment);
      const s = schedule({ ...loan, principal: left, paidInstallments: [] });
      const remaining = s.reduce((a, i) => a + i.emi, 0);
      const fee = (extraPayment * loan.foreclosureFeePct) / 100;
      out.push([`After ₹${extraPayment} prepayment: EMIs left`, s.length], ["…remaining EMI total", both(remaining, r)], ["…prepayment fee", both(fee, r)], ["…interest saved", both(fc.remainingEmis - remaining - extraPayment - fee, r)]);
    }
    return text(`## ${loan.name} payoff (after ${n} installments)\n\n${table(["item", "INR / EUR"], out)}`);
  }));

  server.registerTool("get_reminders", { description: "Reminders from the database: next loan EMI (bank EMI schedule) and whether the debit account covers it, credit-card bills (only for cards with a due day), low balances, budgets at 90%+, money pending to collect, plus 'missing' rows naming the data needed for more (e.g. card due days). No dates are invented.", inputSchema: {} }, wrap(async () => {
    const f = await loadFinance(currentMonth());
    return text(table(["level", "kind", "title", "detail", "due", "days"], f.reminders.map((x) => [x.level, x.kind, x.title, x.detail, x.due ?? "", x.days === undefined ? "" : String(x.days)])));
  }));

  server.registerTool("get_exchange_rate", { description: "Current INR per EUR rate used by the app, and today's market rate.", inputSchema: {} }, wrap(async () => {
    const f = await loadFinance(currentMonth());
    let market: number | null = null;
    try {
      const j = (await (await fetch("https://open.er-api.com/v6/latest/EUR", { next: { revalidate: 86400 } })).json()) as { rates?: Record<string, number> };
      market = j.rates?.INR ? Math.round(j.rates.INR * 100) / 100 : null;
    } catch {
      /* offline */
    }
    return json("Exchange rate (INR per 1 EUR):", { app: f.rate, source: f.settings.rateSource, market });
  }));

  server.registerTool("set_exchange_rate", { description: "Save the INR per EUR rate (persists to the settings table). Pass `market: true` to fetch today's rate.", inputSchema: { rate: z.number().min(1).max(1000).optional(), market: z.boolean().optional() } }, wrap(async ({ rate: v, market }) => {
    let val = v;
    if (market || !val) {
      const j = (await (await fetch("https://open.er-api.com/v6/latest/EUR")).json()) as { rates?: Record<string, number> };
      if (!j.rates?.INR) throw new Error("Could not fetch market rate");
      val = Math.round(j.rates.INR * 100) / 100;
    }
    const saved = await storeRate(val, market || !v ? "open.er-api.com" : "manual");
    changed();
    return text(`Rate saved: ₹${saved} per €.`);
  }));

  server.registerTool("list_categories", { description: "Expense and income categories with sub-categories.", inputSchema: {} }, wrap(async () => {
    const rows = [...Object.entries(EXPENSE_CATEGORIES).map(([c, s]) => ["expense", c, s.join(", ")]), ...Object.entries(INCOME_CATEGORIES).map(([c, s]) => ["income", c, s.join(", ")])];
    const accts = (await repo().listAccounts()).filter((a) => a.source !== "networth");
    const pay = (t: string) => accts.filter((a) => (t === "Credit card" ? a.type === "card" : t === "Cash" ? a.type === "cash" : !["card", "cash"].includes(a.type))).map((a) => a.name).join(", ") || "—";
    return text(`${table(["kind", "category", "sub-categories"], rows)}\n\n## Paid-from / received-in accounts (use these exact names)\n\n${table(["paidFromType", "accounts"], [["Bank", pay("Bank")], ["Credit card", pay("Credit card")], ["Cash", pay("Cash")]])}`);
  }));

  server.registerTool("refresh_data", { description: "Drop all cached data and re-read the database now. Call this after editing the database directly (outside these tools). Returns the sync time.", inputSchema: {} }, wrap(async () => {
    const r = repo();
    r.clearMemo?.();
    try { revalidateTag(DATA_TAG, { expire: 0 }); } catch { /* outside request */ }
    try { revalidatePath("/", "layout"); } catch { /* ignore */ }
    const at = (await r.lastSyncedAt?.()) ?? Date.now();
    return text(`Synced with the database at ${new Date(at).toISOString()} (mode: ${r.mode}).`);
  }));

  // ---------- account / loan maintenance (replaces hand-editing the old sheet) ----------
  server.registerTool("save_account", {
    description: "Create or update an account / card / hand-typed asset by exact name. Use it to re-sync a balance (set opening = the bank app's balance and countedFrom = tomorrow), set a card's limit or bill due day, a low-balance alert, or update a net-worth asset (crypto, blocked account, receivable). Omitted fields keep their current value.",
    inputSchema: {
      name: z.string().min(1), type: z.enum(["bank", "cash", "card", "wallet", "crypto", "blocked", "receivable"]).optional(), currency: z.enum(["INR", "EUR"]).optional(),
      opening: z.number().optional().describe("opening balance in the account currency (cards: opening due, negative = credit)"),
      countedFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional().describe("only entries on/after this date move the balance"),
      limit: z.number().min(0).nullable().optional(), dueDay: z.number().int().min(1).max(31).nullable().optional(), lowBalance: z.number().min(0).nullable().optional(),
      netWorthOnly: z.boolean().optional().describe("hand-typed asset, hidden from paid-from pickers"),
    },
  }, wrap(async (a) => {
    const cur = (await repo().listAccounts()).find((x) => x.name === a.name);
    if (!cur && !a.type) throw new Error("New account: `type` is required");
    const pick = <T,>(v: T | null | undefined, old: T | undefined) => (v === null ? undefined : v === undefined ? old : v);
    const acc: Account = {
      name: a.name, type: a.type ?? cur!.type, currency: a.currency ?? cur?.currency ?? "INR", opening: a.opening ?? cur?.opening ?? 0,
      countedFrom: pick(a.countedFrom, cur?.countedFrom), limit: pick(a.limit, cur?.limit), dueDay: pick(a.dueDay, cur?.dueDay), lowBalance: pick(a.lowBalance, cur?.lowBalance),
      source: (a.netWorthOnly ?? cur?.source === "networth") ? "networth" : "app",
    };
    await repo().saveAccount(acc);
    changed();
    return json(cur ? "Account updated." : "Account created.", acc);
  }));

  server.registerTool("save_loan", {
    description: "Create or update a loan. Informal loans (family, no schedule): emi 0 and informalOutstanding = amount still owed. Scheduled loans: principal, annualRate, emi, emiDay, startDate (first EMI). Omitted fields keep their current value.",
    inputSchema: {
      id: z.string().optional().describe("existing loan id from get_loans; omit to create"), name: z.string().optional(), principal: z.number().min(0).optional(), annualRate: z.number().min(0).optional(),
      emi: z.number().min(0).optional(), emiDay: z.number().int().min(0).max(31).optional(), startDate: z.string().optional(), debitAccount: z.string().optional(),
      foreclosureFeePct: z.number().min(0).optional(), informalOutstanding: z.number().min(0).nullable().optional(),
    },
  }, wrap(async (a) => {
    const cur = a.id ? (await repo().listLoans()).find((l) => l.id === a.id) : undefined;
    if (a.id && !cur) throw new Error(`Unknown loan '${a.id}'`);
    if (!cur && !a.name) throw new Error("New loan: `name` is required");
    const loan: Loan = {
      id: cur?.id ?? `l-${Date.now().toString(36)}`, name: a.name ?? cur!.name, principal: a.principal ?? cur?.principal ?? a.informalOutstanding ?? 0,
      annualRate: a.annualRate ?? cur?.annualRate ?? 0, emi: a.emi ?? cur?.emi ?? 0, emiDay: a.emiDay ?? cur?.emiDay ?? 0, startDate: a.startDate ?? cur?.startDate ?? "",
      debitAccount: a.debitAccount ?? cur?.debitAccount ?? "", foreclosureFeePct: a.foreclosureFeePct ?? cur?.foreclosureFeePct ?? 0, paidInstallments: cur?.paidInstallments ?? [],
      informalOutstanding: a.informalOutstanding === null ? undefined : a.informalOutstanding ?? cur?.informalOutstanding,
    };
    await repo().saveLoan(loan);
    changed();
    return json(cur ? "Loan updated." : "Loan created.", loan);
  }));

  server.registerTool("set_emi_paid", {
    description: "Mark an installment of the bank EMI schedule (the one get_reminders uses) as paid or unpaid. Without args, lists the schedules.",
    inputSchema: { planId: z.string().optional(), n: z.number().int().min(1).optional(), paid: z.boolean().optional() },
  }, wrap(async ({ planId, n, paid }) => {
    const plans = await repo().emiPlans();
    if (!planId || !n) return text(plans.map((p) => `## ${p.name} (plan ${p.id}) · EMI ${fmtInr(p.emi)}${p.debitAccount ? ` from ${p.debitAccount}` : ""}\n\n${table(["#", "due", "EMI ₹", "paid"], p.schedule.map((x) => [x.n, x.date, fmtInr(x.emi), x.paid ? "yes" : ""]))}`).join("\n\n") || "_(no EMI schedules)_");
    await repo().setEmiPaid(planId, n, paid ?? true);
    changed();
    return text(`EMI #${n} of ${planId} marked ${paid ?? true ? "paid" : "unpaid"}.`);
  }));

  return server;
}
