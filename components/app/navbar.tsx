"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "./theme";
import { RefreshButton } from "./refresh-button";
import { MonthSwitcher } from "./month-switcher";
import { RateControl } from "./rate-control";
import { cn } from "@/lib/utils";
import { logout } from "@/app/(app)/login/actions";

export const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/expenses", label: "Expenses" },
  { href: "/income", label: "Income" },
  { href: "/balances", label: "Balances" },
  { href: "/net-worth", label: "Net worth" },
  { href: "/loans", label: "Loans" },
  { href: "/budgets", label: "Budgets" },
];
/** Settings-type pages: in the More and Menu dropdowns only, never in the inline nav. */
export const EXTRA = [{ href: "/connect", label: "Connect AI" }];

const link = "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-1 text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50";
const active = "bg-muted text-foreground font-medium";

export function Navbar({ rate, source, auth = false, syncedAt = 0 }: { rate: number; source: string; auth?: boolean; syncedAt?: number }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const q = sp.get("m") ? `?m=${sp.get("m")}` : "";
  return (
    <header className="sticky top-0 z-40 border-b pt-[env(safe-area-inset-top)] bg-background/90 backdrop-blur-md">
      {/* Grid: logo | nav (shrinks, collapses) | actions — columns can't overlap. */}
      <div className="mx-auto grid h-[58px] max-w-6xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 sm:gap-3 sm:px-4 2xl:max-w-7xl">
        <Link href={`/${q}`} data-hdr="logo" data-tap className="flex shrink-0 items-center gap-2 whitespace-nowrap font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded-lg bg-primary font-mono text-xs text-primary-foreground">₹€</span>
          <span className="hidden sm:inline md:hidden xl:inline">ledger.</span>
        </Link>
        <nav className="hidden min-w-0 flex-nowrap items-center gap-0.5 overflow-hidden text-sm lg:flex">
          {NAV.map((n, i) => (
            <Link key={n.href} data-hdr={`nav-${i}`} href={`${n.href}${q}`} prefetch className={cn(link, i >= 4 && "hidden 2xl:inline-flex", pathname === n.href && active)}>
              {n.label}
            </Link>
          ))}
          <DropdownMenu>
            <DropdownMenuTrigger data-hdr="more" className={cn(link, "gap-1 2xl:hidden", [...NAV.slice(4), ...EXTRA].some((n) => n.href === pathname) && active)}>
              More <ChevronDown className="size-3.5" strokeWidth={1.5} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-40">
              {[...NAV.slice(4), ...EXTRA].map((n) => (
                <DropdownMenuItem key={n.href} asChild><Link href={`${n.href}${q}`}>{n.label}</Link></DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
        <div className="col-start-3 flex shrink-0 flex-nowrap items-center justify-end gap-1 whitespace-nowrap">
          <div data-hdr="month"><MonthSwitcher /></div>
          <div data-hdr="rate" className="hidden shrink-0 xl:block"><RateControl rate={rate} source={source} /></div>
          <RefreshButton syncedAt={syncedAt} />
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" data-hdr="menu" aria-label="Menu"><Menu className="size-4" strokeWidth={1.5} /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {[...NAV, ...EXTRA].map((n) => (
                <DropdownMenuItem key={n.href} asChild><Link href={`${n.href}${q}`}>{n.label}</Link></DropdownMenuItem>
              ))}
              {auth && (
                <DropdownMenuItem onClick={async () => {
                  navigator.serviceWorker?.controller?.postMessage("clear-pages");
                  await logout();
                }}>Sign out</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="flex justify-center border-t py-1.5 xl:hidden"><RateControl rate={rate} source={source} /></div>
    </header>
  );
}
