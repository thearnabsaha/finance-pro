"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Landmark, LayoutDashboard, PiggyBank, Receipt, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/income", label: "Income", icon: Wallet },
  { href: "/balances", label: "Balances", icon: Landmark },
  { href: "/budgets", label: "Budgets", icon: PiggyBank },
];

/** iOS: fixed bars ride up on top of the keyboard, so hide the tab bar while a text field is focused. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const isField = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.tagName === "TEXTAREA" || t.isContentEditable || (t.tagName === "INPUT" && !["checkbox", "radio", "button", "submit"].includes((t as HTMLInputElement).type)));
    const fin = (e: FocusEvent) => isField(e.target) && setOpen(true);
    const fout = () => setTimeout(() => setOpen(isField(document.activeElement)), 50);
    document.addEventListener("focusin", fin);
    document.addEventListener("focusout", fout);
    return () => { document.removeEventListener("focusin", fin); document.removeEventListener("focusout", fout); };
  }, []);
  return open;
}

/**
 * Mobile-only bottom tab bar (respects the home-indicator safe area).
 *
 * Portaled to document.body so position:fixed is always relative to the viewport.
 * Inside the app shell, iOS Safari often promotes that wrapper to a compositor layer
 * (backdrop-filter on the sticky header, overflow/scroll) which creates a containing
 * block — fixed then scrolls with the page. Blur lives on an inner layer so the fixed
 * element itself has no backdrop-filter (another WebKit footgun).
 */
export function BottomTabs() {
  const pathname = usePathname();
  const kb = useKeyboardOpen();
  const sp = useSearchParams();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  if (pathname === "/login" || pathname === "/offline" || kb) return null;
  const q = sp.get("m") ? `?m=${sp.get("m")}` : "";

  const nav = (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] md:hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-background/95 backdrop-blur-md" />
      <ul className="relative mx-auto grid max-w-md grid-cols-5">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link href={`${href}${q}`} prefetch aria-current={active ? "page" : undefined}
                className={cn("flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] text-muted-foreground transition-colors", active && "text-foreground font-medium")}>
                <Icon className="size-5" strokeWidth={active ? 2 : 1.5} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  if (!mounted) return nav;
  return createPortal(nav, document.body);
}
