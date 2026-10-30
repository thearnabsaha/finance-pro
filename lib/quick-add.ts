import { format } from "date-fns";
import { EXPENSE_CATEGORIES } from "./categories";
import type { EntryInput } from "./types";

const KEYWORDS: [RegExp, string, string][] = [
  [/swiggy|zomato|pizza|burger|biryani|restaurant|cafe|coffee|doner/, "Food", "Extra Food"],
  [/lunch|dinner|breakfast|mess|tiffin|thali|canteen/, "Food", "Daily Food"],
  [/blinkit|zepto|veg|veggies|fruit|sabzi|rewe|lidl|aldi|grocer/, "Food", "Fruits and veggies"],
  [/masala|spice/, "Food", "Masala"],
  [/water/, "Food", "Water"],
  [/rent/, "Rent", "Rent"],
  [/electric(ity)? bill|power|electricity/, "Rent", "Electricity"],
  [/maid/, "Rent", "Maid"],
  [/wifi|wi-fi|internet|broadband|jio|airtel/, "Rent", "Internet"],
  [/gym/, "Health", "Gym"],
  [/doctor|clinic/, "Health", "Doctor"],
  [/checkup|check up|test|lab/, "Health", "Check ups"],
  [/shirt|shoes|sneaker|jeans|fashion|myntra/, "Items", "Fashion"],
  [/cable|charger|electronic|headphone/, "Items", "Electric"],
  [/detergent|household|soap|broom/, "Items", "Household items"],
  [/concert|gig/, "Entertainment", "Concert"],
  [/trip|travel|hotel/, "Entertainment", "Trip"],
  [/movie|pvr|inox|cinema/, "Entertainment", "Movies"],
  [/netflix/, "Entertainment", "Netflix"],
  [/medicine|pharmacy|tablet/, "Supplements", "Medicine"],
  [/protein|whey|creatine/, "Supplements", "Gym things"],
  [/sunscreen|skincare|skin care|moisturi/, "Supplements", "Skin care things"],
  [/simmi|date/, "For Simmi", "Date with her"],
  [/gift/, "For Simmi", "Gifts for her"],
  [/insurance|premium/, "Insurance", "Term Life"],
  [/emi|loan/, "Loan", "Personal loan EMI"],
  [/uber|ola|rapido|metro|bus|train|auto|cab|fuel|petrol|db ticket/, "Transport", ""],
  [/course|book|udemy|education/, "Education", ""],
  [/donat|charity/, "Donation", ""],
  [/home|mom|dad/, "To Home", ""],
  [/sip|mutual|stock|invest/, "Investment", ""],
  [/amazon/, "Amazon Extra", ""],
  [/marathon|race/, "Marathon", ""],
];

export interface QuickAddResult {
  ok: boolean;
  entry?: EntryInput;
  error?: string;
}

/** Parses free text like "450 swiggy food", "€12 doner", "1200 uber card", "25 eur rewe". */
export function parseQuickAdd(text: string, defaults: { bank: string; card: string; germanyAccount: string }): QuickAddResult {
  const raw = text.trim();
  const lower = raw.toLowerCase();
  const m = lower.match(/(₹|rs\.?|inr|€|eur)?\s*(\d+(?:[.,]\d{1,2})?)\s*(₹|rs\.?|inr|€|eur|euro|k)?/);
  if (!m) return { ok: false, error: "Start with an amount, e.g. '450 swiggy food'" };
  let amount = parseFloat(m[2].replace(",", "."));
  if (m[3] === "k") amount *= 1000;
  const eur = [m[1], m[3]].some((x) => x === "€" || x === "eur" || x === "euro") || /germany|berlin|munich/.test(lower);
  const rest = lower.replace(m[0], " ").replace(/\b(eur|euro|inr|rs|germany|india|card|cash|upi|bank)\b/g, " ").trim();

  let category = "";
  let sub = "";
  // Direct category / sub-category names first
  for (const [c, subs] of Object.entries(EXPENSE_CATEGORIES)) {
    const s = subs.find((x) => rest.includes(x.toLowerCase()));
    if (s) { category = c; sub = s; break; }
  }
  if (!category) {
    const hit = KEYWORDS.find(([re]) => re.test(rest));
    if (hit) [, category, sub] = hit;
  }
  if (!category) {
    const c = Object.keys(EXPENSE_CATEGORIES).find((x) => rest.includes(x.toLowerCase()));
    if (c) { category = c; sub = EXPENSE_CATEGORIES[c][0] ?? ""; }
  }
  if (!category) { category = "Food"; sub = "Extra Food"; }

  const words = raw.replace(m[0].trim(), "").replace(/\b(eur|euro|inr|rs|card|cash|upi|bank)\b/gi, "").replace(/[₹€]/g, "").trim();
  const name = words ? words.replace(/\s+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : sub || category;
  const paidFromType = /\bcard\b/.test(lower) ? "Credit card" : /\bcash\b/.test(lower) ? "Cash" : "Bank";
  const paidFromAccount = eur ? defaults.germanyAccount : paidFromType === "Credit card" ? defaults.card : paidFromType === "Cash" ? "Cash" : defaults.bank;
  return {
    ok: true,
    entry: {
      date: format(new Date(), "yyyy-MM-dd"), category, subCategory: sub, name, details: "", note: "quick-add",
      country: eur ? "Germany" : "India", amount, paidFromType: eur ? "Bank" : paidFromType, paidFromAccount,
    },
  };
}
