import "server-only";
import { z } from "zod";
import { getRepo } from "./repo";
import type { EntryInput } from "./types";

/** Shared validation + write logic used by server actions and the MCP server. */
export const entrySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().min(1),
  subCategory: z.string().default(""),
  name: z.string().min(1).max(120),
  details: z.string().max(300).default(""),
  note: z.string().max(200).default(""),
  country: z.enum(["India", "Germany"]),
  amount: z.number().positive(),
  paidFromType: z.enum(["Bank", "Cash", "Credit card"]),
  paidFromAccount: z.string().min(1),
});
export const kindSchema = z.enum(["expense", "income"]);

export const transferSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    from: z.string().min(1),
    to: z.string().min(1),
    inr: z.number().positive(),
    note: z.string().max(200).default(""),
  })
  .refine((t) => t.from !== t.to, "From and To must differ");

/** Split bill: full charge as an expense + the friend's share as income into a bank account. */
export async function splitBill(data: EntryInput, friendShare: number, friendName: string, receiveInto: string) {
  const share = z.number().positive().max(data.amount).parse(friendShare);
  await getRepo().addEntry("expense", { ...data, note: [data.note, "split bill"].filter(Boolean).join(" · ") });
  await getRepo().addEntry("income", {
    ...data, category: "Split payback", subCategory: "", name: `Payback: ${friendName || "friend"} (${data.name})`,
    amount: share, paidFromType: "Bank", paidFromAccount: receiveInto, note: "split bill",
  });
}

export async function storeRate(rate: number, source = "manual") {
  const r = z.number().min(1).max(1000).parse(rate);
  await getRepo().setStoredRate(r, source);
  return r;
}

export const accountSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.enum(["bank", "cash", "card", "wallet", "crypto", "blocked", "receivable"]),
  currency: z.enum(["INR", "EUR"]),
  opening: z.number().finite(),
  countedFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  limit: z.number().min(0).optional(),
  dueDay: z.number().int().min(1).max(31).optional(),
  lowBalance: z.number().min(0).optional(),
  source: z.enum(["networth", "app"]).optional(),
});

export const loanSchema = z.object({
  id: z.string().min(1).max(60),
  name: z.string().trim().min(1).max(120),
  principal: z.number().min(0),
  annualRate: z.number().min(0).max(100),
  emi: z.number().min(0),
  emiDay: z.number().int().min(0).max(31),
  startDate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
  debitAccount: z.string().max(80),
  foreclosureFeePct: z.number().min(0).max(100),
  paidInstallments: z.array(z.number().int().positive()),
  informalOutstanding: z.number().min(0).optional(),
});
