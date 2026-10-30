import type { Account, Budget, EmiPlan, Entry, EntryInput, EntryKind, Loan, Transfer } from "../types";

/** Data access contract. Two implementations: Postgres (Neon) and local demo (FAKE data). */
export interface FinanceRepository {
  readonly mode: "db" | "demo";
  listEntries(kind: EntryKind): Promise<Entry[]>;
  addEntry(kind: EntryKind, input: EntryInput): Promise<void>;
  updateEntry(kind: EntryKind, id: string, input: EntryInput): Promise<void>;
  deleteEntry(kind: EntryKind, id: string): Promise<void>;
  listTransfers(): Promise<Transfer[]>;
  addTransfer(t: Omit<Transfer, "id">): Promise<void>;
  deleteTransfer(id: string): Promise<void>;
  listAccounts(): Promise<Account[]>;
  /** Create or update an account (matched by name). */
  saveAccount(a: Account): Promise<void>;
  /** Delete an account by name (its log rows stay). */
  deleteAccount(name: string): Promise<void>;
  listLoans(): Promise<Loan[]>;
  /** Create or update a loan (matched by id). */
  saveLoan(l: Loan): Promise<void>;
  deleteLoan(id: string): Promise<void>;
  setInstallmentPaid(loanId: string, n: number, paid: boolean): Promise<void>;
  /** The bank's EMI schedules (drive the EMI reminders). */
  emiPlans(): Promise<EmiPlan[]>;
  setEmiPaid(planId: string, n: number, paid: boolean): Promise<void>;
  listBudgets(): Promise<Budget[]>;
  setBudget(b: Budget): Promise<void>;
  /** Saved INR per EUR override, if any. */
  getStoredRate(): Promise<{ rate: number; source: string } | null>;
  setStoredRate(rate: number, source: string): Promise<void>;
  /** When the cached data was last read from the database (ms epoch). */
  lastSyncedAt?(): Promise<number>;
  /** Drop any in-process cache (Refresh / writes). */
  clearMemo?(): void;
}
