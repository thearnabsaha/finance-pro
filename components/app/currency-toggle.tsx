"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export const CCY_KEY = "ccy";
/** Runs before paint (in <head>) so the chosen currency shows without a flash. */
export const CCY_SCRIPT = `try{var c=localStorage.getItem("${CCY_KEY}");if(c==="eur")document.documentElement.dataset.ccy="eur"}catch(e){}`;

function applyCcy(c: "inr" | "eur") {
  const root = window.document.documentElement;
  if (c === "eur") root.setAttribute("data-ccy", "eur");
  else root.removeAttribute("data-ccy");
  try { window.localStorage.setItem(CCY_KEY, c); } catch {}
  window.document.cookie = `${CCY_KEY}=${c}; path=/; max-age=31536000; samesite=lax`;
}

/** ₹ / € segmented switch. Persists in localStorage + a cookie; default ₹. */
export function CurrencyToggle({ className, rate }: { className?: string; rate?: number }) {
  const [ccy, setCcy] = useState<"inr" | "eur">("inr");
  useEffect(() => {
    const t = setTimeout(() => setCcy(document.documentElement.dataset.ccy === "eur" ? "eur" : "inr"), 0);
    return () => clearTimeout(t);
  }, []);
  const pick = (c: "inr" | "eur") => {
    setCcy(c);
    applyCcy(c);
  };
  const tip = "€ mode: each income/expense is converted at the ECB rate of its own date, and totals add those up. Balances, net worth and debt are point-in-time, so they use today's rate" + (rate ? ` (₹${rate.toFixed(2)}/€, same as the rate chip).` : ".");
  return (
    <div role="radiogroup" aria-label="Display currency" title={tip} className={cn("inline-flex h-9 items-center rounded-lg border bg-card p-0.5 font-mono text-sm", className)}>
      {(["inr", "eur"] as const).map((c) => (
        <button key={c} type="button" role="radio" aria-checked={ccy === c} onClick={() => pick(c)}
          className={cn("h-full min-w-10 rounded-md px-3 transition-colors", ccy === c ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
          {c === "inr" ? "₹" : "€"}
        </button>
      ))}
    </div>
  );
}
