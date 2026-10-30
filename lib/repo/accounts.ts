import type { Account } from "../types";

/**
 * Demo accounts & cards (FAKE numbers, demo mode only). In database mode accounts live in the
 * `accounts` table. ACCOUNTS_JSON (same shape) overrides these for the demo.
 */
export const DEMO_ACCOUNTS: Account[] = [
  { name: "ICICI Bank", type: "bank", currency: "INR", opening: 20000, lowBalance: 5000 },
  { name: "SBI Bank", type: "bank", currency: "INR", opening: 60000, lowBalance: 5000 },
  { name: "PNB Bank", type: "bank", currency: "INR", opening: 8000, lowBalance: 2000 },
  { name: "Cash", type: "cash", currency: "INR", opening: 3000 },
  { name: "ICICI Card", type: "card", currency: "INR", opening: 0, limit: 100000, dueDay: 18 },
  { name: "Amazon Pay Card", type: "card", currency: "INR", opening: 0, limit: 60000, dueDay: 2 },
  { name: "Amazon Pay balance", type: "wallet", currency: "INR", opening: 400 },
  { name: "NeuCoins", type: "wallet", currency: "INR", opening: 250 },
  { name: "Binance", type: "crypto", currency: "INR", opening: 7000 },
  { name: "Expatrio (blocked)", type: "blocked", currency: "EUR", opening: 11000 },
  { name: "Friends owe me", type: "receivable", currency: "INR", opening: 1500 },
];

export function loadAccounts(): Account[] {
  const raw = process.env.ACCOUNTS_JSON;
  if (raw) {
    try {
      return JSON.parse(raw) as Account[];
    } catch {
      console.warn("ACCOUNTS_JSON is not valid JSON; using demo accounts");
    }
  }
  return DEMO_ACCOUNTS;
}
