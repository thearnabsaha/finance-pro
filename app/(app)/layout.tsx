import { Suspense } from "react";
import { Navbar } from "@/components/app/navbar";
import { Footer } from "@/components/app/footer";
import { BottomTabs } from "@/components/app/bottom-tabs";
import { Pwa } from "@/components/app/pwa";
import { getSettings } from "@/lib/settings";
import { getRepo } from "@/lib/repo";
import { authEnabled } from "@/lib/auth";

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

/** App chrome (header, footer, bottom tabs, PWA). The public landing page (app/(landing)) has its own. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const mode = getRepo().mode;
  return (
    <div className="flex min-h-full flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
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
    </div>
  );
}
