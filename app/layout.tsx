import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { DM_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/app/theme";
import { Navbar } from "@/components/app/navbar";
import { Footer } from "@/components/app/footer";
import { Toaster } from "@/components/ui/sonner";
import { BottomTabs } from "@/components/app/bottom-tabs";
import { Pwa } from "@/components/app/pwa";
import { CCY_SCRIPT } from "@/components/app/currency-toggle";
import { getSettings } from "@/lib/settings";
import { getRepo } from "@/lib/repo";
import { authEnabled } from "@/lib/auth";

const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const SPLASH_SIZES: [number, number, number][] = [
  [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3], [375, 812, 3], [414, 896, 3], [414, 896, 2], [375, 667, 2], [440, 956, 3], [402, 874, 3],
];
const SPLASH = SPLASH_SIZES.flatMap(([w, h, d]) =>
  (["dark", "light"] as const).map((t) => ({
    url: `/splash/${t}-${w * d}x${h * d}.png`,
    media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait) and (prefers-color-scheme: ${t})`,
  })),
);

export const metadata: Metadata = {
  title: { default: "ledger. · ₹/€ expense tracker", template: "%s · ledger." },
  description: "Personal expense tracker in INR and EUR: logs, balances, net worth, loans and budgets.",
  robots: { index: false, follow: false },
  applicationName: "Finance Pro",
  appleWebApp: { capable: true, title: "Finance Pro", statusBarStyle: "black-translucent", startupImage: SPLASH },
  icons: { icon: [{ url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf8" },
    { media: "(prefers-color-scheme: dark)", color: "#070707" },
  ],
};

/** Data-backed header bits stream in on their own: the shell + page skeleton never wait on the database. */
async function NavbarWithData() {
  const repo = getRepo();
  const [settings, syncedAt] = await Promise.all([getSettings(), repo.lastSyncedAt?.().catch(() => 0) ?? 0]);
  return <Navbar rate={settings.rate} source={settings.rateSource} auth={authEnabled()} syncedAt={syncedAt || 0} />;
}
async function FooterWithData({ mode }: { mode: "demo" | "db" }) {
  const settings = await getSettings();
  return <Footer mode={mode} rate={settings.rate} />;
}

/** Same box as the real header (58px bar + the rate row below xl) so nothing jumps when it streams in. */
function NavbarSkeleton() {
  return (
    <header aria-hidden className="sticky top-0 z-40 border-b bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-[58px] max-w-6xl items-center px-3 sm:px-4 2xl:max-w-7xl">
        <span className="grid size-7 place-items-center rounded-lg bg-primary font-mono text-xs text-primary-foreground">₹€</span>
      </div>
      <div data-skel="rate" className="flex justify-center border-t py-1.5 xl:hidden"><span className="block h-7" /></div>
    </header>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const mode = getRepo().mode;
  return (
    <html lang="en" suppressHydrationWarning className={`${dmSans.variable} ${geistMono.variable} h-full antialiased`}>
      <head><script dangerouslySetInnerHTML={{ __html: CCY_SCRIPT }} /></head>
      <body className="flex min-h-full flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <ThemeProvider>
          <Suspense fallback={<NavbarSkeleton />}>
            <NavbarWithData />
          </Suspense>
          {mode === "demo" && (
            <div className="border-b bg-muted/60 py-1.5 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Demo mode · FAKE sample data · set DATABASE_URL to connect Postgres (see README)
            </div>
          )}
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:pt-12">{children}</main>
          <Suspense fallback={null}><FooterWithData mode={mode} /></Suspense>
          <Suspense fallback={null}><BottomTabs /></Suspense>
          <Pwa />
          <Toaster position="top-center" offset={{ top: "calc(16px + env(safe-area-inset-top))" }} mobileOffset={{ top: "calc(12px + env(safe-area-inset-top))" }} />
        </ThemeProvider>
      </body>
    </html>
  );
}
