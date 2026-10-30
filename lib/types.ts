export type Country = "India" | "Germany";
export type Currency = "INR" | "EUR";
export type PaidFromType = "Bank" | "Cash" | "Credit card";
export type EntryKind = "expense" | "income";

/** One row of the Expense log / Income log (input columns only + computed values). */
export interface Entry {
  id: string; // database row id (demo: "demo-…")
  kind: EntryKind;
  date: string; // yyyy-MM-dd
  category: string;
  subCategory: string;
  name: string;
  details: string;
  note: string;
  country: Country;
  amount: number; // original amount, in the country's currency
  paidFromType: PaidFromType;
  paidFromAccount: string; // for income: the account it was received into
}

export type EntryInput = Omit<Entry, "id" | "kind">;

export type AccountType = "bank" | "cash" | "card" | "wallet" | "crypto" | "blocked" | "receivable";

export interface Account {
  name: string; // must match "Paid from account" names in the logs exactly
  type: AccountType;
  currency: Currency;
  opening: number; // opening balance (for cards: opening dues) in account currency
  limit?: number; // cards only, INR
  dueDay?: number; // cards only: bill due day of month
  lowBalance?: number; // warn below this (INR)
  /** Only log rows dated on/after this (yyyy-MM-dd) count; earlier ones are inside the opening. */
  countedFrom?: string;
  /** "networth" = hand-typed net-worth asset (crypto, receivable…), hidden from account pickers. */
  source?: "networth" | "app";
}

export interface Transfer {
  id: string;
  date: string;
  from: string;
  to: string;
  inr: number;
  note: string;
  source?: "app";
}

export interface Loan {
  id: string;
  name: string;
  principal: number; // INR
  annualRate: number; // percent, 0 for interest-free
  emi: number; // 0 for informal loans
  emiDay: number;
  startDate: string; // first EMI date yyyy-MM-dd
  debitAccount: string;
  foreclosureFeePct: number;
  paidInstallments: number[]; // 1-based installment numbers marked paid
  informalOutstanding?: number; // for loans without a schedule (e.g. family)
}

export interface Budget {
  category: string;
  india: number; // INR / month
  germany: number; // EUR / month
}

export interface Settings {
  rate: number; // INR per EUR
  rateSource: string;
}

/** A bank EMI schedule (formerly the sheet's 'Loan' tab). */
export interface EmiPlan {
  id: string;
  name: string;
  emi: number;
  emiDay?: number;
  debitAccount: string;
  loanId?: string;
  schedule: { n: number; date: string; emi: number; interest?: number; principal?: number; balance?: number; paid: boolean }[];
}
