"use client";
import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  useEffect(() => console.error(error), [error]);
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <div className="rounded-xl border bg-card p-6 font-mono text-sm">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">receipt · error</p>
        <h2 className="mt-3 font-sans text-lg font-semibold">Couldn&apos;t load your data</h2>
        <p className="mt-2 text-muted-foreground">
          The database may be waking up or briefly unreachable. Wait a few seconds and try again.
        </p>
        <Button className="mt-5" disabled={pending} onClick={() => start(() => { router.refresh(); reset(); })}>
          <RotateCw className="mr-2 size-4" /> Retry
        </Button>
      </div>
    </div>
  );
}
