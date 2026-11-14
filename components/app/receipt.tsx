import { cn } from "@/lib/utils";
import { ReceiptShell } from "./receipt-shell";

/** Thermal-printout card: scalloped edges, mono header, optional barcode footer. */
export function Receipt({ title, meta, children, className, barcode, footer, flush }: { title?: string; meta?: string; children: React.ReactNode; className?: string; barcode?: boolean; footer?: React.ReactNode; flush?: boolean }) {
  return (
    <ReceiptShell className={cn("my-2.5", flush ? "px-0" : "px-5", className)}>
      {(title || meta) && (
        <div className={cn("mb-4 flex items-center justify-between gap-2", flush && "px-5")}>
          {title && <span className="label-mono">{title}</span>}
          {meta && <span className="label-mono">{meta}</span>}
        </div>
      )}
      {children}
      {(footer || barcode) && (
        <div className="tear -mx-5 mt-5 px-5 pt-4">
          {footer}
          {barcode && <div className="barcode mt-3" aria-hidden />}
        </div>
      )}
    </ReceiptShell>
  );
}

export function ReceiptLine({ label, children, strong }: { label: React.ReactNode; children: React.ReactNode; strong?: boolean }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 py-1.5 text-sm", strong && "border-t border-dashed pt-3 font-semibold")}>
      <span className={cn(!strong && "text-muted-foreground")}>{label}</span>
      {children}
    </div>
  );
}
