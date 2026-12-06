import { isFixedExpense, isLoanExpense } from "@/lib/categories";
import "server-only";
import { endOfMonth, format, parseISO, differenceInCalendarDays, setDate, addMonths } from "date-fns";
import { getRepo } from "./repo";
import { getDailyRates, type DailyRates } from "./fx";
import { getSettings } from "./settings";
import { currencyOf, toEur, toInr } from "./money";
import { monthOf, shiftMonth } from "./month";
import { outstanding, schedule } from "./loan";
import type { Account, Entry, Loan, Transfer } from "./types";

/** inr = one-rate convention (current rate); eur = per-entry € at the ECB rate of the entry's own date. */
export interface Row extends Entry { inr: number; eur: number; currency: "INR" | "EUR"; dayRate: number; rateFallback: boolean }
export interface AccountBalance { account: Account; inr: number; eur: number; spentThisMonth?: number }

const withMoney = (e: Entry, rate: number, fx: DailyRates): Row => {
  const c = currencyOf(e.country);
  const d = fx.rateOn(e.date);
  return { ...e, currency: c, inr: toInr(e.amount, c, rate), eur: toEur(e.amount, c, d.rate), dayRate: d.rate, rateFallback: d.fallback };
};

export function balancesAt(accounts: Account[], exp: Row[], inc: Row[], transfers: Transfer[], rate: number, untilDate: string): AccountBalance[] {
  const map = new Map<string, number>();
  for (const a of accounts) map.set(a.name, toInr(a.opening, a.currency, rate));
  const byName = new Map(accounts.map((a) => [a.name, a]));
  // Only known accounts move; rows dated before an account's "counted from" are already in its opening.
  const add = (name: string, date: string, v: number) => {
    const a = byName.get(name);
    if (!a || date > untilDate || (a.countedFrom && date < a.countedFrom)) return;
    map.set(name, (map.get(name) ?? 0) + v);
  };
  const type = (n: string) => byName.get(n)?.type;
  for (const e of exp) add(e.paidFromAccount, e.date, type(e.paidFromAccount) === "card" ? e.inr : -e.inr);
  for (const e of inc) add(e.paidFromAccount, e.date, type(e.paidFromAccount) === "card" ? -e.inr : e.inr);
  for (const t of transfers) {
    add(t.from, t.date, type(t.from) === "card" ? t.inr : -t.inr);
    add(t.to, t.date, type(t.to) === "card" ? -t.inr : t.inr);
  }
  return accounts.map((a) => ({ account: a, inr: map.get(a.name) ?? 0, eur: (map.get(a.name) ?? 0) / rate }));
}

function loanOutstandingAt(loan: Loan, untilDate: string) {
  if (!loan.emi) return loan.informalOutstanding ?? loan.principal;
  const s = schedule(loan).filter((i) => i.paid && i.date <= untilDate);
  return s.length ? s[s.length - 1].balance : loan.principal;
}

function position(bals: AccountBalance[], loans: Loan[], untilDate: string, current: boolean) {
  // Card credit (negative due) counts as an asset.
  const assets = bals.reduce((a, b) => a + (b.account.type === "card" ? Math.max(0, -b.inr) : b.inr), 0);
  const blocked = bals.filter((b) => b.account.type === "blocked").reduce((a, b) => a + b.inr, 0);
  const cardDues = bals.filter((b) => b.account.type === "card").reduce((a, b) => a + Math.max(0, b.inr), 0);
  const loanDebt = loans.reduce((a, l) => a + (current ? outstanding(l) : loanOutstandingAt(l, untilDate)), 0);
  const debt = cardDues + loanDebt;
  return { assets, blocked, cardDues, loanDebt, debt, netWorth: assets - debt, netWorthExBlocked: assets - blocked - debt };
}

export async function loadFinance(month: string) {
  const repo = getRepo();
  const settings = await getSettings();
  const { rate } = settings;
  const [rawExp, rawInc, transfers, accounts, loans, budgets] = await Promise.all([
    repo.listEntries("expense"), repo.listEntries("income"), repo.listTransfers(), repo.listAccounts(), repo.listLoans(), repo.listBudgets(),
  ]);
  const today = format(new Date(), "yyyy-MM-dd");
  const firstDate = [...rawExp, ...rawInc].map((e) => e.date).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort()[0] ?? today;
  const fx = await getDailyRates(firstDate < today ? firstDate : today, today, rate);
  const expenses = rawExp.map((e) => withMoney(e, rate, fx));
  const income = rawInc.map((e) => withMoney(e, rate, fx));
  const monthEnd = format(endOfMonth(parseISO(`${month}-01`)), "yyyy-MM-dd");
  const isCurrentOrFuture = monthEnd >= today;

  const mExp = expenses.filter((e) => monthOf(e.date) === month);
  const mInc = income.filter((e) => monthOf(e.date) === month);
  const sum = (rows: Row[], k: "inr" | "eur") => rows.reduce((a, r) => a + r[k], 0);

  const group = (rows: Row[]) => {
    const m = new Map<string, { inr: number; eur: number }>();
    rows.forEach((r) => {
      const name = (r.category ?? "").trim() || "Uncategorized";
      const v = m.get(name) ?? { inr: 0, eur: 0 };
      m.set(name, { inr: v.inr + r.inr, eur: v.eur + r.eur });
    });
    return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.inr - a.inr);
  };

  const balances = balancesAt(accounts, expenses, income, transfers, rate, monthEnd);
  balances.forEach((b) => {
    if (b.account.type === "card") b.spentThisMonth = mExp.filter((e) => e.paidFromAccount === b.account.name).reduce((a, e) => a + e.inr, 0);
  });
  const pos = position(balances, loans, monthEnd, isCurrentOrFuture);

  // history: from first data month to selected month
  const firstMonth = [...expenses, ...income].map((e) => monthOf(e.date)).sort()[0] ?? month;
  const history: { month: string; income: number; expenses: number; netWorth: number }[] = [];
  for (let m = firstMonth; m <= month; m = shiftMonth(m, 1)) {
    const end = format(endOfMonth(parseISO(`${m}-01`)), "yyyy-MM-dd");
    const p = position(balancesAt(accounts, expenses, income, transfers, rate, end), loans, end, false);
    history.push({
      month: m,
      income: income.filter((e) => monthOf(e.date) === m).reduce((a, e) => a + e.inr, 0),
      expenses: expenses.filter((e) => monthOf(e.date) === m).reduce((a, e) => a + e.inr, 0),
      netWorth: p.netWorth,
    });
    if (history.length > 36) break;
  }

  const budgetRows = budgets.map((b) => {
    const rows = mExp.filter((e) => e.category === b.category);
    const actualIndia = rows.filter((r) => r.country === "India").reduce((a, r) => a + r.amount, 0);
    const actualGermany = rows.filter((r) => r.country === "Germany").reduce((a, r) => a + r.amount, 0);
    return { ...b, actualIndia, actualGermany, totalInr: toInr(b.india, "INR", rate) + toInr(b.germany, "EUR", rate), actualInr: rows.reduce((a, r) => a + r.inr, 0) };
  });

  const reminders = await buildReminders({ repo, accounts, expenses, income, transfers, rate, today, budgetRows: month === today.slice(0, 7) ? budgetRows : [], loans });

  return {
    mode: repo.mode, settings, rate, month, monthEnd, accounts, loans, transfers,
    expenses, income, mExp, mInc,
    totals: { expInr: sum(mExp, "inr"), expEur: sum(mExp, "eur"), incInr: sum(mInc, "inr"), incEur: sum(mInc, "eur"),
      loanInr: sum(mExp.filter(isLoanExpense), "inr"), loanEur: sum(mExp.filter(isLoanExpense), "eur"), loanCount: mExp.filter(isLoanExpense).length,
      fixedInr: sum(mExp.filter(isFixedExpense), "inr"), fixedEur: sum(mExp.filter(isFixedExpense), "eur"), fixedCount: mExp.filter(isFixedExpense).length,
      expIndia: mExp.filter((e) => e.country === "India").reduce((a, e) => a + e.amount, 0),
      expGermany: mExp.filter((e) => e.country === "Germany").reduce((a, e) => a + e.amount, 0) },
    expByCat: group(mExp.filter((e) => !isLoanExpense(e))), expByCatAll: group(mExp), incByCat: group(mInc), balances, pos, history, budgetRows, reminders,
    fx: { source: "ECB reference rate (Frankfurter)", fallbackCount: [...mExp, ...mInc].filter((r) => r.rateFallback).length },
  };
}
export type Reminder = { level: "info" | "warn" | "danger"; kind: "card" | "emi" | "shortfall" | "low" | "collect" | "budget" | "missing"; title: string; detail: string; due?: string; days?: number };

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const daysLabel = (d: number) => (d < 0 ? `${plural(-d, "day")} overdue` : d === 0 ? "due today" : d === 1 ? "due tomorrow" : `in ${plural(d, "day")}`);
const urgency = (d: number): Reminder["level"] => (d <= 2 ? "danger" : d <= 7 ? "warn" : "info");

async function buildReminders(o: { repo: ReturnType<typeof getRepo>; accounts: Account[]; expenses: Row[]; income: Row[]; transfers: Transfer[]; rate: number; today: string; budgetRows: { category: string; totalInr: number; actualInr: number }[]; loans: Loan[] }): Promise<Reminder[]> {
  const { today } = o;
  const out: Reminder[] = [];
  const base = parseISO(today);
  const nextOn = (day: number) => {
    let d = setDate(base, day);
    if (format(d, "yyyy-MM-dd") < today) d = setDate(addMonths(base, 1), day);
    return d;
  };
  const now = balancesAt(o.accounts, o.expenses, o.income, o.transfers, o.rate, today);
  const plans = (await o.repo.emiPlans().catch(() => [])) ?? [];

  // 1. Loan EMIs: the bank EMI schedules (emi_plans) first, then loans with an EMI.
  const emis: { name: string; emi: number; date: Date; debit?: AccountBalance }[] = [];
  const findAcct = (hint: string) => {
    const num = hint.match(/xx\d+/i)?.[0]?.toLowerCase();
    return now.find((b) => b.account.type !== "card" && (num ? b.account.name.toLowerCase().includes(num) : b.account.name === hint));
  };
  if (plans.length) {
    for (const l of plans) {
      const next = l.schedule.find((s) => !s.paid && s.date >= today);
      if (l.schedule.length && !next) continue; // schedule finished
      const date = next ? parseISO(next.date) : l.emiDay ? nextOn(l.emiDay) : null;
      if (date) emis.push({ name: l.name, emi: next?.emi ?? l.emi, date, debit: findAcct(l.debitAccount) });
    }
  } else {
    for (const l of o.loans.filter((l) => l.emi > 0 && outstanding(l) > 0)) emis.push({ name: l.name, emi: l.emi, date: nextOn(l.emiDay), debit: findAcct(l.debitAccount) });
  }
  for (const e of emis) {
    const days = differenceInCalendarDays(e.date, base);
    out.push({ kind: "emi", level: urgency(days), title: `${e.name} EMI`, detail: `${inr(e.emi)}${e.debit ? ` from ${e.debit.account.name}` : ""} · ${daysLabel(days)}`, due: format(e.date, "yyyy-MM-dd"), days });
    if (e.debit && e.debit.inr < e.emi) out.push({ kind: "shortfall", level: "danger", title: `Top up ${e.debit.account.name}`, detail: `Balance ${inr(e.debit.inr)} · short ${inr(e.emi - e.debit.inr)} for the EMI on ${format(e.date, "d MMM")}`, due: format(e.date, "yyyy-MM-dd"), days });
  }

  // 2. Card bills: only cards that owe money AND have a due day (accounts.due_day).
  const owing = now.filter((b) => b.account.type === "card" && b.inr >= 1);
  for (const b of owing.filter((b) => b.account.dueDay)) {
    const d = nextOn(b.account.dueDay!);
    const days = differenceInCalendarDays(d, base);
    out.push({ kind: "card", level: urgency(days), title: `${b.account.name} bill`, detail: `${inr(b.inr)} outstanding · ${daysLabel(days)}`, due: format(d, "yyyy-MM-dd"), days });
  }
  const noDue = owing.filter((b) => !b.account.dueDay);
  if (noDue.length) out.push({ kind: "missing", level: "info", title: `Due date unknown for ${plural(noDue.length, "card")}`, detail: `${noDue.map((b) => `${b.account.name} ${inr(b.inr)}`).join(" · ")}. Set a due day on the card (Live balances → edit) to get bill reminders.` });

  // 3. Low balance (accounts.low_balance).
  for (const b of now.filter((b) => b.account.lowBalance && b.account.type !== "card" && b.inr < b.account.lowBalance)) {
    out.push({ kind: "low", level: "warn", title: `Low balance: ${b.account.name}`, detail: `${inr(b.inr)} (alert below ${inr(b.account.lowBalance!)})` });
  }

  // 4. Budgets over / near limit (current month only).
  for (const r of o.budgetRows.filter((r) => r.totalInr > 0 && r.actualInr >= 0.9 * r.totalInr)) {
    const over = r.actualInr > r.totalInr;
    out.push({ kind: "budget", level: over ? "danger" : "warn", title: `${r.category} budget ${over ? "over" : "almost used"}`, detail: `${inr(r.actualInr)} of ${inr(r.totalInr)} (${Math.round((r.actualInr / r.totalInr) * 100)}%)` });
  }

  // 5. Money to collect (receivables, no due date).
  const recv = now.filter((b) => b.account.type === "receivable" && b.inr >= 1);
  if (recv.length) out.push({ kind: "collect", level: "info", title: "Pending to collect", detail: recv.map((b) => `${b.account.name} ${inr(b.inr)}`).join(" · ") });

  const rank = { danger: 0, warn: 1, info: 2 } as const;
  return out.sort((a, b) => rank[a.level] - rank[b.level] || (a.days ?? 99) - (b.days ?? 99));
}

export type Finance = Awaited<ReturnType<typeof loadFinance>>;
