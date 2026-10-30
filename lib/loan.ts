import { addMonths, format } from "date-fns";
import { parseDate } from "./month";
import type { Loan } from "./types";

export interface Installment {
  n: number;
  date: string;
  emi: number;
  interest: number;
  principal: number;
  balance: number;
  paid: boolean;
}

/** Reducing-balance amortisation schedule from principal, annual rate and a fixed EMI. */
export function schedule(loan: Loan): Installment[] {
  if (!loan.emi) return [];
  const r = loan.annualRate / 12 / 100;
  let bal = loan.principal;
  const out: Installment[] = [];
  const paid = new Set(loan.paidInstallments);
  const start = parseDate(loan.startDate) ?? new Date();
  for (let n = 1; bal > 0.5 && n <= 600; n++) {
    const interest = bal * r;
    const emi = Math.min(loan.emi, bal + interest);
    const principal = emi - interest;
    bal = Math.max(0, bal - principal);
    out.push({ n, date: format(addMonths(start, n - 1), "yyyy-MM-dd"), emi, interest, principal, balance: bal, paid: paid.has(n) });
  }
  return out;
}

/** Outstanding principal after the paid installments (assumes paid in order). */
export function outstanding(loan: Loan): number {
  if (!loan.emi) return loan.informalOutstanding ?? loan.principal;
  const s = schedule(loan);
  const paidCount = loan.paidInstallments.length;
  return paidCount === 0 ? loan.principal : s[Math.min(paidCount, s.length) - 1]?.balance ?? 0;
}

export function foreclosure(loan: Loan, afterInstallments: number) {
  const s = schedule(loan);
  const principalLeft = afterInstallments <= 0 ? loan.principal : s[Math.min(afterInstallments, s.length) - 1]?.balance ?? 0;
  const fee = (principalLeft * loan.foreclosureFeePct) / 100;
  const remainingEmis = s.slice(afterInstallments).reduce((a, i) => a + i.emi, 0);
  const total = principalLeft + fee;
  return { principalLeft, fee, total, remainingEmis, saved: remainingEmis - total };
}
