"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { refreshData } from "@/app/actions";

/** Header refresh: clears the shared data cache, re-renders, shows "Last synced". Also pull-to-refresh on touch. */
export function RefreshButton({ syncedAt = 0 }: { syncedAt?: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [manual, setSynced] = useState<Date | null>(null);
  // The clock time is only rendered after hydration: the server runs in UTC and the phone in IST, and
  // that text mismatch (React #418) made React throw away the server HTML and re-render every page.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMounted(true), 0); return () => clearTimeout(t); }, []);
  const synced = !mounted ? null : manual && manual.getTime() >= syncedAt ? manual : syncedAt ? new Date(syncedAt) : null;
  const [pull, setPull] = useState(0);
  const y0 = useRef<number | null>(null);


  const refresh = useCallback(() => {
    start(async () => {
      try {
        const r = await refreshData();
        router.refresh();
        setSynced(new Date(r.at));
        toast.success("Synced with the database");
      } catch {
        toast.error("Couldn't refresh — try again in a few seconds");
      }
    });
  }, [router]);

  // Listeners are attached once (state is read through refs). Re-attaching them on every pull
  // update re-rendered the header and re-bound 3 listeners per touchmove frame while scrolling.
  const pullRef = useRef(0);
  const refreshRef = useRef(refresh);
  useEffect(() => { refreshRef.current = refresh; }, [refresh]);
  useEffect(() => {
    const set = (v: number) => { if (v !== pullRef.current) { pullRef.current = v; setPull(v); } };
    const down = (e: TouchEvent) => { y0.current = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; };
    const move = (e: TouchEvent) => {
      if (y0.current === null) return;
      if (window.scrollY > 0) { y0.current = null; set(0); return; }
      set(Math.round(Math.max(0, Math.min(120, e.touches[0].clientY - y0.current)) / 4) * 4);
    };
    const up = () => {
      if (y0.current !== null && pullRef.current > 90) refreshRef.current();
      y0.current = null;
      set(0);
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up, { passive: true });
    window.addEventListener("touchcancel", up, { passive: true });
    return () => {
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
      window.removeEventListener("touchcancel", up);
    };
  }, []);

  return (
    <>
      {pull > 10 && (
        <div className="fixed inset-x-0 top-[calc(env(safe-area-inset-top)+64px)] z-50 flex justify-center" style={{ opacity: pull / 90 }}>
          <span className="rounded-full border bg-background px-3 py-1 font-mono text-xs shadow">
            <RotateCw className="mr-1 inline size-3" style={{ transform: `rotate(${pull * 3}deg)` }} />
            {pull > 90 ? "Release to refresh" : "Pull to refresh"}
          </span>
        </div>
      )}
      <span data-hdr="synced" className="hidden shrink-0 whitespace-nowrap font-mono text-[11px] text-muted-foreground 2xl:inline">
        {synced ? `Last synced ${format(synced, "HH:mm")}` : ""}
      </span>
      <Button variant="ghost" size="icon" onClick={refresh} disabled={pending} data-hdr="refresh" aria-label="Refresh data" title={synced ? `Refresh data · last synced ${format(synced, "HH:mm")}` : "Refresh data"}>
        <RotateCw className={cn("size-4", pending && "animate-spin")} strokeWidth={1.5} />
      </Button>
    </>
  );
}
