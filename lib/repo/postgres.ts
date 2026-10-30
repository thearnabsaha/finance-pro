import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { revalidateTag, unstable_cache } from "next/cache";
import type { FinanceRepository } from "./types";
import type { Account, Budget, Country, EmiPlan, Entry, EntryInput, EntryKind, Loan, PaidFromType, Transfer } from "../types";
import { EXPENSE_CATEGORIES } from "../categories";

/** Shared Next data-cache tag for everything read from the database. Every write expires it. */
export const DATA_TAG = "db";
/** Safety net only: writes from the app and the MCP tools expire the tag immediately. */
const SHARED_REVALIDATE_S = 6 * 60 * 60;

type R = Record<string, unknown>;
const n = (v: unknown) => (v === null || v === undefined || v === "" ? 0 : Number(v));
const opt = (v: unknown) => (v === null || v === undefined || v === "" ? undefined : Number(v));
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));

interface Snapshot {
  entries: Entry[];
  transfers: Transfer[];
  accounts: Account[];
  loans: Loan[];
  plans: EmiPlan[];
  budgets: Budget[];
  settings: Record<string, string>;
}

/**
 * Postgres (Neon serverless, HTTP) implementation. All tables are read with one batched
 * round trip and kept in the Next data cache (tag "db") until a write or Refresh.
 * Schema: db/migrations/*.sql.
 */
export class PostgresRepository implements FinanceRepository {
  readonly mode: "db" | "demo" = "db";
  private sql: NeonQueryFunction<false, false>;
  private shared: () => Promise<{ data: Snapshot; at: number }>;
  syncedAt = 0;

  constructor(url: string) {
    this.sql = neon(url);
    this.shared = unstable_cache(async () => ({ data: await this.fetchAll(), at: Date.now() }), ["db-snapshot-v1"], {
      revalidate: SHARED_REVALIDATE_S,
      tags: [DATA_TAG],
    });
  }

  /** One HTTP round trip (non-interactive transaction) for every table. */
  private async fetchAll(): Promise<Snapshot> {
    const q = this.sql;
    const [entries, transfers, accounts, loans, plans, schedule, budgets, settings] = (await q.transaction([
      q`SELECT id, kind, to_char(date, 'YYYY-MM-DD') AS date, category, sub_category, name, details, note, country, amount, paid_from_type, paid_from_account FROM entries ORDER BY date DESC, id DESC`,
      q`SELECT id, to_char(date, 'YYYY-MM-DD') AS date, from_account, to_account, inr, note FROM transfers ORDER BY date DESC, id DESC`,
      q`SELECT name, type, currency, opening, to_char(counted_from, 'YYYY-MM-DD') AS counted_from, credit_limit, due_day, low_balance, net_worth_only FROM accounts ORDER BY position, name`,
      q`SELECT id, name, principal, annual_rate, emi, emi_day, to_char(start_date, 'YYYY-MM-DD') AS start_date, debit_account, foreclosure_fee_pct, paid_installments, informal_outstanding FROM loans ORDER BY position, name`,
      q`SELECT id, name, emi, emi_day, debit_account, loan_id FROM emi_plans ORDER BY id`,
      q`SELECT plan_id, n, to_char(due_date, 'YYYY-MM-DD') AS due_date, emi, interest, principal, balance_after, paid FROM emi_schedule ORDER BY plan_id, n`,
      q`SELECT category, india, germany FROM budgets ORDER BY category`,
      q`SELECT key, value FROM settings`,
    ], { readOnly: true })) as R[][];
    if (process.env.DB_DEBUG) console.log(`[db] snapshot read: ${entries.length} entries`);
    return {
      entries: entries.map((r): Entry => ({
        id: String(r.id), kind: r.kind as EntryKind, date: s(r.date), category: s(r.category), subCategory: s(r.sub_category), name: s(r.name),
        details: s(r.details), note: s(r.note), country: (r.country === "Germany" ? "Germany" : "India") as Country, amount: n(r.amount),
        paidFromType: (s(r.paid_from_type) || "Bank") as PaidFromType, paidFromAccount: s(r.paid_from_account),
      })),
      transfers: transfers.map((r): Transfer => ({ id: String(r.id), date: s(r.date), from: s(r.from_account), to: s(r.to_account), inr: n(r.inr), note: s(r.note), source: "app" })),
      accounts: accounts.map((r): Account => ({
        name: s(r.name), type: r.type as Account["type"], currency: r.currency === "EUR" ? "EUR" : "INR", opening: n(r.opening),
        countedFrom: s(r.counted_from) || undefined, limit: opt(r.credit_limit), dueDay: opt(r.due_day), lowBalance: opt(r.low_balance),
        source: r.net_worth_only ? "networth" : "app",
      })),
      loans: loans.map((r): Loan => ({
        id: s(r.id), name: s(r.name), principal: n(r.principal), annualRate: n(r.annual_rate), emi: n(r.emi), emiDay: n(r.emi_day), startDate: s(r.start_date),
        debitAccount: s(r.debit_account), foreclosureFeePct: n(r.foreclosure_fee_pct), paidInstallments: ((r.paid_installments as number[]) ?? []).map(Number),
        informalOutstanding: opt(r.informal_outstanding),
      })),
      plans: plans.map((p): EmiPlan => ({
        id: s(p.id), name: s(p.name), emi: n(p.emi), emiDay: opt(p.emi_day), debitAccount: s(p.debit_account), loanId: s(p.loan_id) || undefined,
        schedule: schedule.filter((x) => x.plan_id === p.id).map((x) => ({ n: n(x.n), date: s(x.due_date), emi: n(x.emi), interest: opt(x.interest), principal: opt(x.principal), balance: opt(x.balance_after), paid: !!x.paid })),
      })),
      budgets: budgets.map((r) => ({ category: s(r.category), india: n(r.india), germany: n(r.germany) })),
      settings: Object.fromEntries(settings.map((r) => [s(r.key), s(r.value)])),
    };
  }

  private async snapshot(): Promise<Snapshot> {
    const { data, at } = await this.shared();
    this.syncedAt = at;
    return data;
  }
  async lastSyncedAt() {
    await this.snapshot();
    return this.syncedAt;
  }
  clearMemo() {
    /* no in-process memo: the shared tag is the only cache */
  }
  /** Call after every write: expires the shared "db" tag everywhere. */
  private invalidate() {
    try {
      revalidateTag(DATA_TAG, { expire: 0 });
    } catch {
      /* outside a request context (scripts) */
    }
  }

  // ---------- entries ----------
  async listEntries(kind: EntryKind) {
    return (await this.snapshot()).entries.filter((e) => e.kind === kind);
  }
  async addEntry(kind: EntryKind, e: EntryInput) {
    await this.sql`INSERT INTO entries (kind, date, category, sub_category, name, details, note, country, amount, paid_from_type, paid_from_account)
      VALUES (${kind}, ${e.date}, ${e.category}, ${e.subCategory}, ${e.name}, ${e.details}, ${e.note}, ${e.country}, ${e.amount}, ${e.paidFromType}, ${e.paidFromAccount})`;
    this.invalidate();
  }
  async updateEntry(kind: EntryKind, id: string, e: EntryInput) {
    const rows = await this.sql`UPDATE entries SET date = ${e.date}, category = ${e.category}, sub_category = ${e.subCategory}, name = ${e.name}, details = ${e.details},
      note = ${e.note}, country = ${e.country}, amount = ${e.amount}, paid_from_type = ${e.paidFromType}, paid_from_account = ${e.paidFromAccount}, updated_at = now()
      WHERE id = ${this.id(id)} AND kind = ${kind} RETURNING id`;
    this.invalidate();
    if (!rows.length) throw new Error(`No ${kind} with id ${id}`);
  }
  async deleteEntry(kind: EntryKind, id: string) {
    const rows = await this.sql`DELETE FROM entries WHERE id = ${this.id(id)} AND kind = ${kind} RETURNING id`;
    this.invalidate();
    if (!rows.length) throw new Error(`No ${kind} with id ${id}`);
  }
  private id(v: string) {
    if (!/^\d+$/.test(v)) throw new Error(`Invalid id ${v}`);
    return v;
  }

  // ---------- transfers ----------
  async listTransfers() {
    return (await this.snapshot()).transfers;
  }
  async addTransfer(t: Omit<Transfer, "id">) {
    await this.sql`INSERT INTO transfers (date, from_account, to_account, inr, note) VALUES (${t.date}, ${t.from}, ${t.to}, ${t.inr}, ${t.note})`;
    this.invalidate();
  }
  async deleteTransfer(id: string) {
    await this.sql`DELETE FROM transfers WHERE id = ${this.id(id)}`;
    this.invalidate();
  }

  // ---------- accounts ----------
  async listAccounts() {
    return (await this.snapshot()).accounts;
  }
  async saveAccount(a: Account) {
    await this.sql`INSERT INTO accounts (name, type, currency, opening, counted_from, credit_limit, due_day, low_balance, net_worth_only, position)
      VALUES (${a.name}, ${a.type}, ${a.currency}, ${a.opening}, ${a.countedFrom || null}, ${a.limit ?? null}, ${a.dueDay ?? null}, ${a.lowBalance ?? null}, ${a.source === "networth"},
        (SELECT COALESCE(MAX(position), 0) + 1 FROM accounts))
      ON CONFLICT (name) DO UPDATE SET type = EXCLUDED.type, currency = EXCLUDED.currency, opening = EXCLUDED.opening, counted_from = EXCLUDED.counted_from,
        credit_limit = EXCLUDED.credit_limit, due_day = EXCLUDED.due_day, low_balance = EXCLUDED.low_balance, net_worth_only = EXCLUDED.net_worth_only, updated_at = now()`;
    this.invalidate();
  }
  async deleteAccount(name: string) {
    await this.sql`DELETE FROM accounts WHERE name = ${name}`;
    this.invalidate();
  }

  // ---------- loans ----------
  async listLoans() {
    return (await this.snapshot()).loans;
  }
  async saveLoan(l: Loan) {
    await this.sql`INSERT INTO loans (id, name, principal, annual_rate, emi, emi_day, start_date, debit_account, foreclosure_fee_pct, paid_installments, informal_outstanding, position)
      VALUES (${l.id}, ${l.name}, ${l.principal}, ${l.annualRate}, ${l.emi}, ${l.emiDay}, ${l.startDate || null}, ${l.debitAccount}, ${l.foreclosureFeePct}, ${l.paidInstallments}, ${l.informalOutstanding ?? null},
        (SELECT COALESCE(MAX(position), 0) + 1 FROM loans))
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, principal = EXCLUDED.principal, annual_rate = EXCLUDED.annual_rate, emi = EXCLUDED.emi, emi_day = EXCLUDED.emi_day,
        start_date = EXCLUDED.start_date, debit_account = EXCLUDED.debit_account, foreclosure_fee_pct = EXCLUDED.foreclosure_fee_pct,
        paid_installments = EXCLUDED.paid_installments, informal_outstanding = EXCLUDED.informal_outstanding, updated_at = now()`;
    this.invalidate();
  }
  async deleteLoan(id: string) {
    await this.sql`DELETE FROM loans WHERE id = ${id}`;
    this.invalidate();
  }
  async setInstallmentPaid(loanId: string, i: number, paid: boolean) {
    const rows = paid
      ? await this.sql`UPDATE loans SET paid_installments = (SELECT ARRAY(SELECT DISTINCT x FROM unnest(array_append(paid_installments, ${i}::int)) x ORDER BY x)), updated_at = now() WHERE id = ${loanId} RETURNING id`
      : await this.sql`UPDATE loans SET paid_installments = array_remove(paid_installments, ${i}::int), updated_at = now() WHERE id = ${loanId} RETURNING id`;
    this.invalidate();
    if (!rows.length) throw new Error(`Unknown loan ${loanId}`);
  }
  async emiPlans() {
    return (await this.snapshot()).plans;
  }
  async setEmiPaid(planId: string, i: number, paid: boolean) {
    const rows = await this.sql`UPDATE emi_schedule SET paid = ${paid} WHERE plan_id = ${planId} AND n = ${i} RETURNING n`;
    this.invalidate();
    if (!rows.length) throw new Error(`No installment #${i} in plan ${planId}`);
  }

  // ---------- budgets ----------
  async listBudgets() {
    const list = (await this.snapshot()).budgets;
    if (list.length) return list;
    // First run: seed every category at 0 (like the old 'App Budgets' tab).
    const cats = Object.keys(EXPENSE_CATEGORIES);
    await this.sql.transaction(cats.map((c) => this.sql`INSERT INTO budgets (category) VALUES (${c}) ON CONFLICT DO NOTHING`));
    this.invalidate();
    return cats.map((category) => ({ category, india: 0, germany: 0 }));
  }
  async setBudget(b: Budget) {
    await this.sql`INSERT INTO budgets (category, india, germany) VALUES (${b.category}, ${b.india}, ${b.germany})
      ON CONFLICT (category) DO UPDATE SET india = EXCLUDED.india, germany = EXCLUDED.germany`;
    this.invalidate();
  }

  // ---------- settings ----------
  async getStoredRate() {
    const st = (await this.snapshot()).settings;
    const v = Number(st.rate);
    return v > 0 ? { rate: v, source: st.rate_source || "saved" } : null;
  }
  async setStoredRate(rate: number, source: string) {
    await this.sql.transaction([
      this.sql`INSERT INTO settings (key, value) VALUES ('rate', ${String(rate)}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      this.sql`INSERT INTO settings (key, value) VALUES ('rate_source', ${source}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    ]);
    this.invalidate();
  }
}
