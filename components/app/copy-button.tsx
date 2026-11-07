"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`${label}: ${text.length > 40 ? "snippet" : text}`}
      data-tap
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); } catch { /* old Safari: ignore */ }
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={cn("inline-flex shrink-0 items-center gap-1 rounded-md border bg-background px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground", className)}
    >
      {done ? <Check className="size-3" /> : <Copy className="size-3" />}{done ? "Copied" : label}
    </button>
  );
}

export function Snippet({ code }: { code: string }) {
  return (
    <div className="relative mt-2 rounded-lg border bg-background">
      <pre className="overflow-x-auto px-3 py-2.5 pr-20 font-mono text-[11.5px] leading-5"><code>{code}</code></pre>
      <CopyButton text={code} className="absolute right-2 top-2" />
    </div>
  );
}
