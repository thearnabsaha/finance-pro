import type { Finance } from "./finance";

export const accountOptions = (f: Finance) => f.accounts.map((a) => ({ name: a.name, type: a.type, source: a.source }));
export const quickDefaults = (f: Finance) => ({
  bank: f.accounts.find((a) => a.type === "bank")?.name ?? "Bank",
  card: f.accounts.find((a) => a.type === "card")?.name ?? "Card",
  germanyAccount: f.accounts.find((a) => a.currency === "EUR")?.name ?? f.accounts[0]?.name ?? "Bank",
});
export type PageProps = { searchParams: Promise<{ m?: string }> };
