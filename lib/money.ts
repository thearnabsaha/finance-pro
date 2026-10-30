import type { Country, Currency } from "./types";

export const DEFAULT_RATE = 106.76;
export const currencyOf = (c: Country): Currency => (c === "Germany" ? "EUR" : "INR");

export function toInr(amount: number, currency: Currency, rate: number) {
  return currency === "INR" ? amount : amount * rate;
}
export function toEur(amount: number, currency: Currency, rate: number) {
  return currency === "EUR" ? amount : amount / rate;
}

const inrFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const eurFmt = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 2 });
export const fmtInr = (n: number) => inrFmt.format(Math.round(n) || 0);
export const fmtEur = (n: number) => eurFmt.format(Math.abs(n) < 0.005 ? 0 : n);
export const fmt = (n: number, c: Currency) => (c === "INR" ? fmtInr(n) : fmtEur(n));
export const compactInr = (n: number) =>
  Math.abs(n) >= 1e5 ? `₹${(n / 1e5).toFixed(1)}L` : Math.abs(n) >= 1e3 ? `₹${(n / 1e3).toFixed(1)}k` : `₹${Math.round(n)}`;
