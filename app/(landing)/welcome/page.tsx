import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Bot, CreditCard, Euro, Landmark, Lock, PiggyBank, ReceiptText, ShieldCheck, Smartphone, Wallet, Database,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/app/theme";
import { DashboardMock, PhoneMock } from "@/components/landing/preview";
import { MonthlyTicket } from "@/components/landing/ticket";
import { AiSection } from "@/components/landing/ai-section";
import { SocialIcons, SocialPills } from "@/components/landing/social";
import { cn } from "@/lib/utils";

const TITLE = "Finance Pro · every rupee, every euro, one ledger";
const DESC = "A private ₹/€ money tracker: expenses and income, live balances, card dues, loans and EMIs, budgets and an iPhone app. Connect it to ChatGPT, Claude, Gemini or Cursor and just ask about your money.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  alternates: { canonical: "/" },
  robots: { index: true, follow: false },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Finance Pro",
    title: TITLE,
    description: DESC,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Finance Pro: every rupee, every euro, one quiet ledger" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

/** Installed (home-screen) app opened while signed out: skip the marketing page, go to the sign-in form. */
const STANDALONE = `if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)location.replace('/login')`;

const TICKER = [
  ["🛒", "Groceries", "₹2,340"], ["☕", "Coffee", "₹420"], ["🏠", "Rent", "₹18,000"], ["🚇", "Metro", "₹500"],
  ["💼", "Salary", "+₹1,48,000"], ["📱", "Phone bill", "₹599"], ["🎬", "Movies", "₹780"], ["🏦", "EMI 7 / 24", "₹9,250"],
  ["✈️", "Flight to Berlin", "€212.40"], ["🍕", "Dinner", "₹1,150"], ["⚡", "Electricity", "₹1,870"], ["💳", "Card bill paid", "₹12,400"],
];

const FEATURES: { icon: React.ElementType; title: string; body: string; span?: string; visual?: React.ReactNode }[] = [
  {
    icon: ReceiptText, title: "Expenses & income", span: "sm:col-span-2",
    body: "Log in seconds. Type “450 lunch card” and quick-add fills the amount, category and account. Split bills, edit anything, export to CSV.",
    visual: (
      <div className="mt-5 grid gap-1.5 font-mono text-xs">
        {[["Lunch", "Food", "−₹450"], ["Freelance", "Income", "+₹22,000"], ["Cab home", "Transport", "−₹310"]].map(([a, b, c]) => (
          <div key={a} className="flex items-center justify-between rounded-md border bg-background px-3 py-2">
            <span>{a} <span className="text-muted-foreground">· {b}</span></span>
            <span className={cn("num", c.startsWith("+") && "text-emerald-700 dark:text-positive")}>{c}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    icon: Landmark, title: "Live balances",
    body: "Every bank, wallet and cash pile, updated by each entry and transfer. Net worth is always one glance away.",
    visual: <p className="num mt-5 font-mono text-3xl font-semibold tracking-tight">₹8,42,300<span className="ml-2 align-middle text-xs font-normal text-emerald-700 dark:text-positive">▲ 4.1%</span></p>,
  },
  {
    icon: CreditCard, title: "Cards",
    body: "Card spends become dues, not vanished money. See what you owe per card and clear it with one transfer.",
    visual: (
      <div className="mt-5 flex items-center justify-between rounded-lg border bg-background px-3 py-2.5 font-mono text-xs">
        <span>Demo Card · due</span><span className="num text-destructive">₹12,400</span>
      </div>
    ),
  },
  {
    icon: Wallet, title: "Loans & EMI",
    body: "Track each loan, its EMI schedule and payoff date. Reminders tell you before an EMI is due.",
    visual: (
      <div className="mt-5">
        <div className="flex justify-between font-mono text-[11px] text-muted-foreground"><span>EMI 7 of 24</span><span>₹9,250 / mo</span></div>
        <div className="mt-2 flex gap-[3px]" aria-hidden>
          {Array.from({ length: 24 }).map((_, i) => <span key={i} className={cn("h-2 flex-1 rounded-[2px]", i < 7 ? "bg-foreground" : "bg-muted")} />)}
        </div>
      </div>
    ),
  },
  {
    icon: PiggyBank, title: "Budgets",
    body: "Monthly limits per category, with honest progress bars and a spending tier for the month.",
    visual: (
      <div className="mt-5 space-y-2">
        {[["Food", 68], ["Shopping", 92]].map(([n, v]) => (
          <div key={n as string}>
            <div className="flex justify-between text-xs"><span>{n}</span><span className={cn("num font-mono text-muted-foreground", (v as number) > 90 && "text-destructive")}>{v}%</span></div>
            <div className="mt-1 h-1.5 rounded-full bg-muted"><div className={cn("h-full rounded-full bg-foreground", (v as number) > 90 && "bg-destructive")} style={{ width: `${v}%` }} /></div>
          </div>
        ))}
      </div>
    ),
  },
  {
    icon: Euro, title: "₹ / € conversion", span: "md:col-span-2",
    body: "Every amount in both currencies. Each entry converts at the ECB rate of its own date; balances use today’s rate. Flip the whole app with one toggle.",
    visual: (
      <div className="mt-5 flex flex-wrap items-center gap-3 font-mono">
        <span className="num rounded-lg border bg-background px-3 py-2 text-lg">₹10,000</span>
        <span className="lp-swap text-muted-foreground" aria-hidden>⇄</span>
        <span className="num rounded-lg border bg-background px-3 py-2 text-lg">€102.67</span>
        <span className="text-[11px] text-muted-foreground">at a sample rate of ₹97.40 / €</span>
      </div>
    ),
  },
  {
    icon: Smartphone, title: "An app on your iPhone",
    body: "Add to Home Screen and it runs full-screen like a native app: safe-area aware, works offline for pages you’ve opened, with proper launch screens in light and dark.",
  },
  {
    icon: Bot, title: "AI assistant via MCP", span: "sm:col-span-2 md:col-span-3",
    visual: <a href="#ai" className="mt-4 inline-flex items-center gap-1 text-sm font-medium underline-offset-4 hover:underline">See it in action <ArrowRight className="size-3.5" /></a>,
    body: "Connect ChatGPT, Claude, Gemini, Cursor, Muse or any MCP client with a one-time OAuth sign-in. 25 tools: log expenses, move money, check budgets, plan loan payoffs, by just asking.",
  },
];

function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="label-mono mb-4">{children}</p>;
}

export default function Landing() {
  return (
    <div className="lp relative flex min-h-dvh flex-col overflow-x-clip">
      <script dangerouslySetInnerHTML={{ __html: STANDALONE }} />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-transparent pt-[env(safe-area-inset-top)] backdrop-blur-xl [background:color-mix(in_oklab,var(--background)_72%,transparent)] supports-[backdrop-filter]:border-border/60">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="grid size-8 place-items-center rounded-lg bg-primary font-mono text-xs text-primary-foreground">₹€</span>
            <span>Finance Pro</span>
          </Link>
          <nav className="ml-6 hidden items-center gap-1 text-sm text-muted-foreground md:flex">
            <a href="#features" className="rounded-full px-3 py-1.5 transition-colors hover:text-foreground">Features</a>
            <a href="#preview" className="rounded-full px-3 py-1.5 transition-colors hover:text-foreground">Preview</a>
            <a href="#ai" className="rounded-full px-3 py-1.5 transition-colors hover:text-foreground">Connect AI</a>
            <a href="#about" className="rounded-full px-3 py-1.5 transition-colors hover:text-foreground">About</a>
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle />
            <Button asChild className="h-9 rounded-full px-4"><Link href="/login">Log in <ArrowRight className="size-3.5" /></Link></Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative isolate">
          <div aria-hidden className="lp-grid pointer-events-none absolute inset-0 -z-10" />
          <div aria-hidden className="lp-glow pointer-events-none absolute left-1/2 top-[-12rem] -z-10 h-[38rem] w-[60rem] -translate-x-1/2 rounded-full" />
          <div className="mx-auto max-w-6xl px-4 pb-16 pt-14 text-center sm:px-6 sm:pt-24 lg:pb-24">
            <div className="lp-rise inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-muted-foreground backdrop-blur" style={{ animationDelay: "0ms" }}>
              <span className="relative flex size-1.5"><span className="lp-ping absolute inset-0 rounded-full bg-positive" /><span className="relative size-1.5 rounded-full bg-positive" /></span>
              Private ₹/€ ledger
            </div>
            <h1 className="mx-auto mt-7 max-w-5xl text-balance text-[clamp(2.9rem,12.5vw,7.25rem)] font-semibold leading-[1.06] tracking-[-0.045em]">
              <span className="block">Every rupee.</span>
              <span className="block">Every euro.</span>
              <span className="lp-ink -mb-[0.14em] block pb-[0.14em]">One quiet ledger.</span>
            </h1>
            <p className="lp-rise mx-auto mt-7 max-w-xl text-pretty text-base text-muted-foreground sm:text-lg" style={{ animationDelay: "120ms" }}>
              Finance Pro keeps what you earn, spend, owe and own in one place, in rupees and euros. Live balances, card dues, loan EMIs and budgets, on your iPhone and in your AI assistant.
            </p>
            <div className="lp-rise mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row" style={{ animationDelay: "220ms" }}>
              <Button asChild className="lp-cta h-12 w-full max-w-xs rounded-full px-7 text-base sm:w-auto">
                <Link href="/login">Log in <ArrowRight className="size-4 transition-transform group-hover/button:translate-x-0.5" /></Link>
              </Button>
              <Button asChild variant="outline" className="h-12 w-full max-w-xs rounded-full px-7 text-base sm:w-auto">
                <a href="#features">See what it does</a>
              </Button>
            </div>
            <p className="lp-rise mt-6 font-mono text-[11px] uppercase tracking-widest text-muted-foreground" style={{ animationDelay: "320ms" }}>
              Single user · signed session · your own Postgres
            </p>
          </div>

          {/* Preview */}
          <div id="preview" className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-10 sm:px-6">
            <div className="lp-rise relative" style={{ animationDelay: "380ms" }}>
              <div className="lg:mr-52">
                <DashboardMock />
              </div>
              <PhoneMock className="absolute -bottom-10 right-0 hidden lg:block" />
            </div>
            <p className="mt-16 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground lg:mt-20">Preview uses invented sample numbers · not anyone’s real finances</p>
          </div>
        </section>

        {/* Ticker */}
        <section aria-label="Sample entries" className="border-y bg-card/60 py-4">
          <div className="lp-marquee-mask overflow-hidden">
            <div className="lp-marquee flex w-max gap-3">
              {[...TICKER, ...TICKER].map(([e, n, a], i) => (
                <span key={i} aria-hidden={i >= TICKER.length} className="flex shrink-0 items-center gap-2 rounded-full border bg-background px-3.5 py-1.5 text-sm">
                  <span aria-hidden>{e}</span>{n}<span className={cn("num font-mono text-xs text-muted-foreground", a.startsWith("+") && "text-emerald-700 dark:text-positive")}>{a}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Monthly ticket */}
        <section id="ticket" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-24 sm:px-6 sm:pt-32">
          <div className="grid items-center gap-12 md:grid-cols-2">
            <div className="lp-reveal min-w-0">
              <Kicker>Monthly receipt</Kicker>
              <h2 className="text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.035em] sm:text-6xl">Every month, printed like a ticket.</h2>
              <p className="mt-5 max-w-md text-muted-foreground">Income, spends, dues, EMIs and what you saved, on one notched slip with a barcode at the bottom. The same receipt cards run through the whole app.</p>
              <ul className="mt-6 space-y-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                <li>· Rupees first, euros alongside</li>
                <li>· Tear line between totals and net worth</li>
                <li>· One slip per month</li>
              </ul>
            </div>
            <div className="lp-reveal flex min-w-0 justify-center md:justify-end">
              <MonthlyTicket className="md:rotate-[1.5deg]" />
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-24 sm:px-6 sm:py-32">
          <div className="lp-reveal max-w-2xl">
            <Kicker>What it does</Kicker>
            <h2 className="text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.035em] sm:text-6xl">The whole picture, printed clean.</h2>
            <p className="mt-5 max-w-lg text-muted-foreground">Everything a personal ledger needs and nothing it doesn’t. Monochrome, quiet and fast.</p>
          </div>
          <div className="mt-14 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className={cn("lp-reveal lp-card group relative overflow-hidden rounded-2xl border bg-card p-6", f.span)}>
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg border bg-background"><f.icon className="size-4" strokeWidth={1.6} /></span>
                  <h3 className="font-semibold tracking-tight">{f.title}</h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
                {f.visual}
              </article>
            ))}
          </div>
        </section>

        {/* AI / MCP: connect your AI */}
        <AiSection />

        {/* iPhone + trust */}
        <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6 sm:py-32">
          <div className="grid items-center gap-14 lg:grid-cols-[1fr_auto]">
            <div className="lp-reveal">
              <Kicker>Built for iPhone</Kicker>
              <h2 className="text-balance text-4xl font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl">Lives on your home screen.</h2>
              <p className="mt-5 max-w-lg text-muted-foreground">Open it in Safari, tap Share → Add to Home Screen, and Finance Pro launches full-screen with a bottom tab bar, a keyboard that never zooms the page, and launch screens for light and dark.</p>
              <ul className="mt-10 grid gap-3 sm:grid-cols-3">
                {[
                  [Lock, "Private by default", "One user, a signed 30-day session, nothing visible without logging in."],
                  [Database, "Your database", "Your own Postgres. Export everything to CSV whenever you like."],
                  [ShieldCheck, "No ads, no trackers", "No analytics, no third-party scripts. Just your ledger."],
                ].map(([Icon, t, b]) => {
                  const I = Icon as React.ElementType;
                  return (
                    <li key={t as string} className="rounded-2xl border bg-card p-5">
                      <I className="size-4" strokeWidth={1.6} />
                      <p className="mt-3 text-sm font-semibold">{t as string}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{b as string}</p>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="lp-reveal mx-auto">
              <PhoneMock className="!animate-none lg:!animate-[lp-float_7s_ease-in-out_infinite]" />
            </div>
          </div>
        </section>

        {/* About */}
        <section id="about" aria-labelledby="about-title" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-24 sm:px-6">
          <div className="lp-reveal grid gap-8 rounded-3xl border bg-card p-6 sm:p-10 md:grid-cols-[auto_1fr] md:items-center md:gap-10 lg:p-14">
            <div aria-hidden className="relative grid size-24 place-items-center rounded-2xl border bg-background font-mono text-2xl font-semibold tracking-tight sm:size-28">
              AS
              <span className="absolute -bottom-2 -right-2 grid size-9 place-items-center rounded-lg bg-primary font-mono text-[11px] text-primary-foreground">₹€</span>
            </div>
            <div>
              <Kicker>About</Kicker>
              <h2 id="about-title" className="text-balance text-4xl font-semibold leading-[1.02] tracking-[-0.035em] sm:text-5xl">Built by Arnab Saha.</h2>
              <p className="mt-4 max-w-2xl text-pretty text-muted-foreground">Finance Pro is a personal project by Arnab Saha: a private rupee-and-euro ledger he designed and built end to end with Next.js, Postgres and MCP. Say hi or follow along:</p>
              <div className="mt-6"><SocialPills /></div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="lp-reveal relative isolate overflow-hidden rounded-3xl border bg-card px-6 py-16 text-center sm:py-24">
            <div aria-hidden className="lp-grid pointer-events-none absolute inset-0 -z-10 opacity-70" />
            <h2 className="mx-auto max-w-3xl text-balance text-4xl font-semibold leading-[1.06] tracking-[-0.04em] sm:text-7xl">Your money, on one receipt.</h2>
            <p className="mx-auto mt-5 max-w-md text-muted-foreground">Already set up? Log in and pick up where you left off.</p>
            <Button asChild className="lp-cta mt-9 h-12 rounded-full px-8 text-base">
              <Link href="/login">Log in to Finance Pro <ArrowUpRight className="size-4" /></Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-6 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground sm:flex-row">
          <span className="flex items-center gap-2"><span className="grid size-5 place-items-center rounded bg-primary text-[8px] text-primary-foreground">₹€</span>Finance Pro · {new Date().getFullYear()}</span>
          <span className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2"><a href="#features" className="hover:text-foreground">Features</a><a href="#ai" className="hover:text-foreground">Connect AI</a><a href="#about" className="hover:text-foreground">About</a><Link href="/login" className="hover:text-foreground">Log in</Link><SocialIcons className="-my-1" /></span>
        </div>
      </footer>
    </div>
  );
}
