"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const BUMP = 14; // target notch spacing (px)
const R = 5; // notch radius (px)

/** Outline of the receipt: flat top/bottom with whole semicircular notches, straight sides. One closed path. */
function receiptPath(w: number, h: number) {
  const o = 0.5; // half the 1px stroke, keeps the line inside the box and crisp
  const n = Math.max(1, Math.round((w - 2 * o) / BUMP));
  const step = (w - 2 * o) / n;
  const r = Math.min(R, step / 2 - 1);
  let d = `M${o},${o}`;
  for (let i = 0; i < n; i++) {
    const c = o + step * (i + 0.5);
    d += ` L${c - r},${o} A${r},${r} 0 0 0 ${c + r},${o}`;
  }
  d += ` L${w - o},${o} L${w - o},${h - o}`;
  for (let i = n - 1; i >= 0; i--) {
    const c = o + step * (i + 0.5);
    d += ` L${c + r},${h - o} A${r},${r} 0 0 0 ${c - r},${h - o}`;
  }
  return `${d} L${o},${h - o} Z`;
}

/** Card with a pixel-exact, unbroken receipt outline (SVG path computed from the real size). */
export function ReceiptShell({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el, { box: "border-box" });
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn("receipt-shell relative isolate min-w-0 overflow-x-auto", !size && "bg-card", className)}>
      {size && (
        <svg aria-hidden className="receipt-svg pointer-events-none absolute inset-0 -z-10" width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`}>
          <path d={receiptPath(size.w, size.h)} fill="var(--card)" stroke="none" />
        </svg>
      )}
      {children}
      {size && (
        <svg aria-hidden className="receipt-svg pointer-events-none absolute inset-0 z-10" width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`}>
          <path d={receiptPath(size.w, size.h)} fill="none" stroke="var(--receipt-line)" strokeWidth={1} strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}
