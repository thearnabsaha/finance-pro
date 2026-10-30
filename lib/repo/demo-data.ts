/**
 * ⚠️ FAKE DEMO DATA. Every name, amount and date below is invented for the demo
 * and has nothing to do with real finances. Account names mirror the *shape* of the
 * real data; edit lib/repo/accounts.ts to change the demo accounts.
 */
import { format, addDays } from "date-fns";
import { EXPENSE_CATEGORIES } from "../categories";
import type { Budget, Entry, Loan, Transfer } from "../types";

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const NAMES: Record<string, string[]> = {
  "Daily Food": ["Mess thali", "Canteen lunch", "Tiffin"],
  "Extra Food": ["Swiggy biryani", "Zomato pizza", "Cafe coffee"],
  "Fruits and veggies": ["Blinkit veggies", "Fruit stall"],
  Masala: ["Spice pack"], Water: ["Water cans"],
  Rent: ["Flat rent"], Electricity: ["Power bill"], Maid: ["Maid salary"], Internet: ["Wi-Fi bill"],
  Gym: ["Gym membership"], Doctor: ["Clinic visit"], "Check ups": ["Blood test"],
  Fashion: ["Sneakers"], Electric: ["USB-C cable"], "Household items": ["Detergent"],
  Concert: ["Gig tickets"], Trip: ["Weekend bus trip"], Movies: ["Movie night"], Netflix: ["Netflix"], Others: ["Bowling"],
  Medicine: ["Pharmacy"], "Gym things": ["Whey protein"], "Skin care things": ["Sunscreen"],
  "Her Food": ["Momos"], "Date with her": ["Dinner date"], "Gifts for her": ["Flowers"], Amazon: ["Amazon order"],
  "Term Life": ["Term premium"], "Personal loan EMI": ["Demo loan EMI"],
};

export function seedEntries(): Entry[] {
  const r = rng(42);
  const out: Entry[] = [];
  let id = 1;
  const months = ["2026-08", "2026-09", "2026-10"];
  const cats = Object.entries(EXPENSE_CATEGORIES).filter(([c]) => !["Loan", "Insurance", "Rent"].includes(c));
  for (const m of months) {
    const day = (d: number) => `${m}-${String(d).padStart(2, "0")}`;
    const push = (e: Omit<Entry, "id">) => out.push({ ...e, id: `demo-${id++}` });
    // fixed monthly items
    push({ kind: "expense", date: day(1), category: "Rent", subCategory: "Rent", name: "Flat rent", details: "", note: "FAKE", country: "India", amount: 12000, paidFromType: "Bank", paidFromAccount: "SBI Bank" });
    push({ kind: "expense", date: day(5), category: "Loan", subCategory: "Personal loan EMI", name: "Demo loan EMI", details: "", note: "FAKE", country: "India", amount: 15000, paidFromType: "Bank", paidFromAccount: "ICICI Bank" });
    push({ kind: "expense", date: day(9), category: "Rent", subCategory: "Internet", name: "Wi-Fi bill", details: "", note: "FAKE", country: "India", amount: 599, paidFromType: "Credit card", paidFromAccount: "ICICI Card" });
    push({ kind: "income", date: day(1), category: "Salary", subCategory: "", name: "Demo Corp salary", details: "", note: "FAKE", country: "India", amount: 55000, paidFromType: "Bank", paidFromAccount: "ICICI Bank" });
    push({ kind: "income", date: day(18), category: "Course selling", subCategory: "", name: "Course sales", details: "", note: "FAKE", country: "India", amount: Math.round(3000 + r() * 6000), paidFromType: "Bank", paidFromAccount: "SBI Bank" });
    const n = m === "2026-10" ? 18 : 26;
    for (let i = 0; i < n; i++) {
      const [cat, subs] = cats[Math.floor(r() * cats.length)];
      const sub = subs.length ? subs[Math.floor(r() * subs.length)] : "";
      const germany = r() < 0.12;
      const t = r();
      const type = t < 0.5 ? "Bank" : t < 0.8 ? "Credit card" : "Cash";
      const acct = type === "Bank" ? (r() < 0.6 ? "ICICI Bank" : "SBI Bank") : type === "Cash" ? "Cash" : r() < 0.5 ? "ICICI Card" : "Amazon Pay Card";
      const base = cat === "Investment" ? 3000 : cat === "To Home" ? 4000 : cat === "Education" ? 2000 : 150;
      const amount = germany ? Math.round((5 + r() * 40) * 100) / 100 : Math.round(base + r() * base * 2);
      push({
        kind: "expense", date: day(1 + Math.floor(r() * (m === "2026-10" ? 24 : 28))), category: cat, subCategory: sub,
        name: (NAMES[sub] ?? [cat])[Math.floor(r() * (NAMES[sub]?.length ?? 1))], details: "", note: "FAKE",
        country: germany ? "Germany" : "India", amount, paidFromType: germany ? "Bank" : type,
        paidFromAccount: germany ? "Expatrio (blocked)" : acct,
      });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export function seedTransfers(): Transfer[] {
  const t: Transfer[] = [];
  ["2026-08", "2026-09", "2026-10"].forEach((m, i) => {
    t.push({ id: `t-${i}a`, date: `${m}-12`, from: "SBI Bank", to: "ICICI Card", inr: 6000, note: "FAKE card bill payment" });
    t.push({ id: `t-${i}b`, date: `${m}-03`, from: "SBI Bank", to: "ICICI Bank", inr: 5000, note: "FAKE top-up for EMI" });
  });
  t.push({ id: "t-f1", date: "2026-09-20", from: "ICICI Bank", to: "Friends owe me", inr: 2500, note: "FAKE lent to a friend" });
  return t;
}

export function seedLoans(): Loan[] {
  return [
    { id: "personal", name: "Personal loan (demo)", principal: 300000, annualRate: 11, emi: 15000, emiDay: 5, startDate: "2026-06-05", debitAccount: "ICICI Bank", foreclosureFeePct: 3, paidInstallments: [1, 2, 3, 4, 5] },
    { id: "family", name: "Loan from family (demo)", principal: 100000, annualRate: 0, emi: 0, emiDay: 0, startDate: "2026-01-01", debitAccount: "", foreclosureFeePct: 0, paidInstallments: [], informalOutstanding: 100000 },
  ];
}

export function seedBudgets(): Budget[] {
  const defaults: Record<string, [number, number]> = {
    Rent: [13000, 0], Food: [7000, 120], Health: [1500, 30], Items: [2000, 50], Entertainment: [2000, 40],
    Supplements: [1500, 20], "For Simmi": [2500, 30], Loan: [15000, 0], Transport: [1500, 49],
  };
  return Object.keys(EXPENSE_CATEGORIES).map((c) => ({ category: c, india: defaults[c]?.[0] ?? 0, germany: defaults[c]?.[1] ?? 0 }));
}

export const demoToday = () => format(addDays(new Date(), 0), "yyyy-MM-dd");
