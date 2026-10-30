"use server";

import { revalidatePath, updateTag } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { getRepo } from "@/lib/repo";
import { RATE_COOKIE } from "@/lib/settings";
import { DATA_TAG } from "@/lib/repo/postgres";
import type { EntryKind } from "@/lib/types";
import { accountSchema, entrySchema, kindSchema, loanSchema, splitBill, storeRate, transferSchema } from "@/lib/service";

export type EntryPayload = z.input<typeof entrySchema>;

type Result = { ok: true } | { ok: false; error: string };
const done = (): Result => {
  getRepo().clearMemo?.();
  updateTag(DATA_TAG);
  revalidatePath("/", "layout");
  return { ok: true };
};

/** Manual "Refresh": drop the shared data cache and re-render. Returns the sync time (ISO). */
export async function refreshData(): Promise<{ ok: true; at: string }> {
  const repo = getRepo();
  repo.clearMemo?.();
  updateTag(DATA_TAG);
  revalidatePath("/", "layout");
  // Force the real re-read now so the returned time is the true sync time.
  const at = (await repo.lastSyncedAt?.()) ?? Date.now();
  return { ok: true, at: new Date(at).toISOString() };
}
const fail = (e: unknown): Result => ({ ok: false, error: e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ") : String((e as Error)?.message ?? e) });

export async function saveEntry(kind: EntryKind, payload: EntryPayload, id?: string): Promise<Result> {
  try {
    const k = kindSchema.parse(kind);
    const data = entrySchema.parse(payload);
    if (id) await getRepo().updateEntry(k, id, data);
    else await getRepo().addEntry(k, data);
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Split bill: log the full card charge as an expense + friend's share as income into a bank. */
export async function saveSplitBill(payload: EntryPayload, friendShare: number, friendName: string, receiveInto: string): Promise<Result> {
  try {
    const data = entrySchema.parse(payload);
    await splitBill(data, friendShare, friendName, receiveInto);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function deleteEntry(kind: EntryKind, id: string): Promise<Result> {
  try {
    await getRepo().deleteEntry(kindSchema.parse(kind), id);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function addTransfer(payload: z.input<typeof transferSchema>): Promise<Result> {
  try {
    await getRepo().addTransfer(transferSchema.parse(payload));
    return done();
  } catch (e) {
    return fail(e);
  }
}
export async function deleteTransfer(id: string): Promise<Result> {
  try {
    await getRepo().deleteTransfer(id);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function toggleInstallment(loanId: string, n: number, paid: boolean): Promise<Result> {
  try {
    await getRepo().setInstallmentPaid(loanId, n, paid);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function saveBudget(category: string, india: number, germany: number): Promise<Result> {
  try {
    await getRepo().setBudget({ category, india: z.number().min(0).parse(india), germany: z.number().min(0).parse(germany) });
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function setRate(rate: number, source = "manual"): Promise<Result> {
  try {
    await storeRate(rate, source);
    (await cookies()).delete(RATE_COOKIE); // legacy cookie override
    return done();
  } catch (e) {
    return fail(e);
  }
}

/** Create/update an account (replaces editing the old sheet's Live balances / Net Worth / Credit Cards tabs). `prevName` renames. */
export async function saveAccount(payload: z.input<typeof accountSchema>, prevName?: string): Promise<Result> {
  try {
    const a = accountSchema.parse(payload);
    const repo = getRepo();
    if (prevName && prevName !== a.name && (await repo.listAccounts()).some((x) => x.name === a.name)) throw new Error(`An account named “${a.name}” already exists`);
    await repo.saveAccount(a);
    if (prevName && prevName !== a.name) await repo.deleteAccount(prevName);
    return done();
  } catch (e) {
    return fail(e);
  }
}
export async function deleteAccount(name: string): Promise<Result> {
  try {
    await getRepo().deleteAccount(z.string().min(1).parse(name));
    return done();
  } catch (e) {
    return fail(e);
  }
}
export async function saveLoan(payload: z.input<typeof loanSchema>): Promise<Result> {
  try {
    await getRepo().saveLoan(loanSchema.parse(payload));
    return done();
  } catch (e) {
    return fail(e);
  }
}
export async function deleteLoan(id: string): Promise<Result> {
  try {
    await getRepo().deleteLoan(z.string().min(1).parse(id));
    return done();
  } catch (e) {
    return fail(e);
  }
}
