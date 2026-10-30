import type { FinanceRepository } from "./types";
import type { Account, Budget, EmiPlan, Entry, EntryInput, EntryKind, Loan, Transfer } from "../types";
import { seedBudgets, seedEntries, seedLoans, seedTransfers } from "./demo-data";
import { loadAccounts } from "./accounts";

interface Store {
  entries: Entry[];
  transfers: Transfer[];
  loans: Loan[];
  budgets: Budget[];
  accounts: Account[];
  rate: { rate: number; source: string } | null;
  plans: EmiPlan[];
  seq: number;
}

// In-memory store that survives hot reloads (resets when the server restarts).
const g = globalThis as unknown as { __financeStore?: Store };
export function store(): Store {
  if (!g.__financeStore) {
    g.__financeStore = { entries: seedEntries(), transfers: seedTransfers(), loans: seedLoans(), budgets: seedBudgets(), accounts: loadAccounts(), rate: null, plans: [], seq: 1000 };
  }
  return g.__financeStore;
}

/** Local demo implementation backed by FAKE sample data. */
export class DemoRepository implements FinanceRepository {
  readonly mode: "db" | "demo" = "demo";
  async listEntries(kind: EntryKind) {
    return store().entries.filter((e) => e.kind === kind).sort((a, b) => b.date.localeCompare(a.date));
  }
  async addEntry(kind: EntryKind, input: EntryInput) {
    const s = store();
    s.entries.push({ ...input, kind, id: `demo-${++s.seq}` });
  }
  async updateEntry(kind: EntryKind, id: string, input: EntryInput) {
    const s = store();
    s.entries = s.entries.map((e) => (e.id === id ? { ...input, id, kind } : e));
  }
  async deleteEntry(_kind: EntryKind, id: string) {
    const s = store();
    s.entries = s.entries.filter((e) => e.id !== id);
  }
  async listTransfers() {
    return [...store().transfers].sort((a, b) => b.date.localeCompare(a.date));
  }
  async addTransfer(t: Omit<Transfer, "id">) {
    const s = store();
    s.transfers.push({ ...t, id: `t-${++s.seq}` });
  }
  async deleteTransfer(id: string) {
    const s = store();
    s.transfers = s.transfers.filter((t) => t.id !== id);
  }
  async listAccounts() {
    return store().accounts;
  }
  async saveAccount(a: Account) {
    const s = store();
    s.accounts = s.accounts.some((x) => x.name === a.name) ? s.accounts.map((x) => (x.name === a.name ? a : x)) : [...s.accounts, a];
  }
  async deleteAccount(name: string) {
    const s = store();
    s.accounts = s.accounts.filter((x) => x.name !== name);
  }
  async saveLoan(l: Loan) {
    const s = store();
    s.loans = s.loans.some((x) => x.id === l.id) ? s.loans.map((x) => (x.id === l.id ? l : x)) : [...s.loans, l];
  }
  async deleteLoan(id: string) {
    const s = store();
    s.loans = s.loans.filter((x) => x.id !== id);
  }
  async emiPlans() {
    return store().plans;
  }
  async setEmiPaid(planId: string, n: number, paid: boolean) {
    const row = store().plans.find((p) => p.id === planId)?.schedule.find((r) => r.n === n);
    if (row) row.paid = paid;
  }
  async listLoans() {
    return store().loans;
  }
  async setInstallmentPaid(loanId: string, n: number, paid: boolean) {
    const loan = store().loans.find((l) => l.id === loanId);
    if (!loan) return;
    const set = new Set(loan.paidInstallments);
    if (paid) set.add(n);
    else set.delete(n);
    loan.paidInstallments = [...set].sort((a, b) => a - b);
  }
  async listBudgets() {
    return store().budgets;
  }
  async setBudget(b: Budget) {
    const s = store();
    s.budgets = s.budgets.map((x) => (x.category === b.category ? b : x));
    if (!s.budgets.some((x) => x.category === b.category)) s.budgets.push(b);
  }
  async getStoredRate() {
    return store().rate;
  }
  async setStoredRate(rate: number, source: string) {
    store().rate = { rate, source };
  }
}
