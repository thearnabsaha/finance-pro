"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const DISMISS_KEY = "pwa-install-dismissed";

/** Registers the service worker (production only) and shows a small install hint. */
export function Pwa() {
  const [evt, setEvt] = useState<BIP | null>(null);
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    const BUILD = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";
    let reloadRequested = false;
    let toasted = false;
    const reload = () => { reloadRequested = true; location.reload(); };
    const offer = () => {
      if (toasted) return;
      toasted = true;
      toast("New version available", { duration: Infinity, action: { label: "Reload", onClick: reload } });
    };
    let reg: ServiceWorkerRegistration | undefined;
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      // ?v=<build> changes every deploy -> the browser installs a new worker (skipWaiting + clients.claim, old caches purged).
      navigator.serviceWorker.register(`/sw.js?v=${BUILD}`, { scope: "/", updateViaCache: "none" }).then((r) => { reg = r; }).catch(() => {});
      navigator.serviceWorker.addEventListener("controllerchange", () => { if (reloadRequested) location.reload(); });
    }
    // An open tab / home-screen app keeps its old JS until reloaded. Ask the server which build is live.
    let lastHidden = 0;
    const check = async (resumed: boolean) => {
      if (process.env.NODE_ENV !== "production") return;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const { build } = (await res.json()) as { build?: string };
        if (!build || build === BUILD) return;
        reg?.update().catch(() => {});
        if (resumed) reload(); // coming back to the app after a while: just load the new version
        else offer();
      } catch {}
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") { lastHidden = Date.now(); return; }
      check(lastHidden > 0 && Date.now() - lastHidden > 30_000);
    };
    const onFocus = () => check(false);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", (e) => { if ((e as PageTransitionEvent).persisted) check(true); }); // bfcache restore
    const poll = setInterval(() => document.visibilityState === "visible" && check(false), 10 * 60_000);
    const first = setTimeout(() => check(false), 3000);
    const cleanupVersion = () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("focus", onFocus); clearInterval(poll); clearTimeout(first); };
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    const dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    if (standalone || dismissed) return cleanupVersion;
    const onBip = (e: Event) => {
      e.preventDefault();
      setEvt(e as BIP);
      setHidden(false);
    };
    window.addEventListener("beforeinstallprompt", onBip);
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const t = setTimeout(() => {
      if (isIos) {
        setIos(true);
        setHidden(false);
      }
    }, 0);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      clearTimeout(t);
      cleanupVersion();
    };
  }, []);

  if (hidden) return null;
  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setHidden(true);
  };
  const banner = (
    <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border bg-card px-3 py-2.5 shadow-md md:bottom-4">
      <Download className="size-4 shrink-0" strokeWidth={1.5} />
      <p className="flex-1 text-sm">
        {ios ? <>Install: tap <span className="font-medium">Share</span> → <span className="font-medium">Add to Home Screen</span></> : "Install Finance as an app"}
      </p>
      {!ios && evt && (
        <Button size="sm" onClick={async () => { await evt.prompt(); await evt.userChoice; dismiss(); }}>Install</Button>
      )}
      <Button variant="ghost" size="icon" className="size-7" aria-label="Dismiss" onClick={dismiss}><X className="size-4" /></Button>
    </div>
  );
  // Same trap as BottomTabs: keep fixed bars out of the app-shell containing block on iOS.
  if (!mounted) return banner;
  return createPortal(banner, document.body);
}
