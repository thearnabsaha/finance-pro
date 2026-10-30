import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { RetryButton } from "./retry";

export const metadata: Metadata = { title: "Offline" };
export const dynamic = "force-static";

export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-sm py-16 text-center">
      <div className="rounded-xl border bg-card p-8 shadow-sm">
        <WifiOff className="mx-auto size-8 text-muted-foreground" strokeWidth={1.5} />
        <h1 className="mt-4 text-xl font-semibold tracking-tight">You&apos;re offline</h1>
        <p className="mt-1 text-sm text-muted-foreground">Pages you opened recently still work. New entries need a connection.</p>
        <div className="my-5 border-t-2 border-dashed" />
        <RetryButton />
      </div>
    </div>
  );
}
