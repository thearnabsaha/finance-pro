import { fmtEur, fmtInr } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Display-currency aware amount. Renders both and lets CSS pick (html[data-ccy="eur"]),
 * so it works in server components, has no hydration flash and needs no re-render.
 * `alt` = the secondary (other-currency) value.
 */
export function Ccy({ inr, eur, alt = false }: { inr: number; eur: number; alt?: boolean }) {
  return (
    <>
      <span className={alt ? "ccy-eur" : "ccy-inr"}>{fmtInr(inr)}</span>
      <span className={alt ? "ccy-inr" : "ccy-eur"}>{fmtEur(eur)}</span>
    </>
  );
}

/** Every amount in both ₹ and €. Primary = the chosen display currency (₹ default), secondary = the other. */
export function Dual({ inr, eur, className, size = "sm", align = "right", note }: { inr: number; eur: number; className?: string; size?: "sm" | "lg" | "xl"; align?: "left" | "right" | "center"; note?: string }) {
  return (
    <span title={note} className={cn("num inline-flex flex-col leading-tight", align === "right" ? "items-end" : align === "center" ? "items-center" : "items-start", className)}>
      <span className={cn("font-semibold", size === "xl" ? "text-3xl tracking-tight" : size === "lg" ? "text-xl" : "text-sm")}><Ccy inr={inr} eur={eur} /></span>
      <span className={cn("font-mono text-muted-foreground", size === "sm" ? "text-[11px]" : "text-xs")}><Ccy inr={inr} eur={eur} alt /></span>
    </span>
  );
}
