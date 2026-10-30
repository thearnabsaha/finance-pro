import { addMonths, format, parse, isValid } from "date-fns";

/** Month keys are "yyyy-MM". Switcher range: Aug 2026 → Dec 2027. */
export const MONTH_START = "2026-08";
export const MONTH_END = "2027-12";

export function allMonths(): string[] {
  const out: string[] = [];
  let d = parse(MONTH_START, "yyyy-MM", new Date());
  const end = parse(MONTH_END, "yyyy-MM", new Date());
  while (d <= end) {
    out.push(format(d, "yyyy-MM"));
    d = addMonths(d, 1);
  }
  return out;
}

export function currentMonth(): string {
  const m = format(new Date(), "yyyy-MM");
  const months = allMonths();
  if (m < months[0]) return months[0];
  if (m > months[months.length - 1]) return months[months.length - 1];
  return m;
}

export function resolveMonth(m?: string | string[]): string {
  const v = Array.isArray(m) ? m[0] : m;
  return v && allMonths().includes(v) ? v : currentMonth();
}

export const monthLabel = (m: string, long = false) =>
  format(parse(m, "yyyy-MM", new Date()), long ? "MMMM yyyy" : "MMM yy");
export const monthOf = (date: string) => date.slice(0, 7);
export const shiftMonth = (m: string, n: number) => format(addMonths(parse(m, "yyyy-MM", new Date()), n), "yyyy-MM");

const DATE_FORMATS = ["yyyy-MM-dd", "dd/MM/yyyy", "d/M/yyyy", "d MMM yyyy", "dd MMM yyyy", "d MMMM yyyy", "dd-MMM-yyyy", "d-MMM-yyyy", "MM/dd/yyyy", "d-M-yyyy", "dd.MM.yyyy", "d.M.yyyy", "yyyy/MM/dd"];

/**
 * Parses a date value: spreadsheet serial numbers (days since 1899-12-30),
 * ISO yyyy-MM-dd (optionally with time), dd/MM/yyyy, d MMM yyyy, etc. Returns null on failure.
 */
export function parseDate(raw: unknown): Date | null {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date) return isValid(raw) ? raw : null;
  const asNum = typeof raw === "number" ? raw : /^\d+(\.\d+)?$/.test(String(raw).trim()) ? Number(String(raw).trim()) : NaN;
  if (Number.isFinite(asNum) && asNum > 20000 && asNum < 80000) {
    const ms = Date.UTC(1899, 11, 30) + Math.floor(asNum) * 86400000;
    const u = new Date(ms);
    return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
  }
  const s = String(raw).trim();
  if (!s) return null;
  const head = /^\d{4}-\d{2}-\d{2}[T ]/.test(s) ? s.slice(0, 10) : s;
  for (const f of DATE_FORMATS) {
    const d = parse(head, f, new Date());
    if (isValid(d) && d.getFullYear() > 1900 && d.getFullYear() < 2200) return d;
  }
  return null;
}

/** Normalises a date value to yyyy-MM-dd; returns the raw text (or "") if unparseable. */
export function normaliseDate(raw: unknown): string {
  const d = parseDate(raw);
  return d ? format(d, "yyyy-MM-dd") : String(raw ?? "").trim();
}

/** Safe display formatting: never throws; falls back to raw text or "—". */
export function fmtDate(value: string | null | undefined, pattern = "dd MMM"): string {
  const d = parseDate(value);
  return d ? format(d, pattern) : (value && String(value).trim()) || "—";
}
