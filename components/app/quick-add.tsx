"use client";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { CornerDownLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseQuickAdd } from "@/lib/quick-add";
import { fmt } from "@/lib/money";
import { currencyOf } from "@/lib/money";
import { saveEntry } from "@/app/actions";

/** Type "450 swiggy food" → parsed preview → Enter to log. */
export function QuickAdd({ defaults }: { defaults: { bank: string; card: string; germanyAccount: string } }) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const parsed = useMemo(() => (text.trim() ? parseQuickAdd(text, defaults) : null), [text, defaults]);

  const submit = () => {
    if (!parsed?.ok || !parsed.entry) return;
    const entry = parsed.entry;
    start(async () => {
      const res = await saveEntry("expense", entry);
      if (res.ok) {
        toast.success(`Logged ${entry.name} · ${fmt(entry.amount, currencyOf(entry.country))}`);
        setText("");
      } else toast.error(res.error);
    });
  };

  return (
    <div className="rounded-xl border bg-card p-3">
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Sparkles className="ml-1 size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Quick add: 450 swiggy food · €12 doner · 1200 uber card" className="border-0 bg-transparent shadow-none focus-visible:ring-0 dark:bg-transparent" aria-label="Quick add expense" />
        <Button type="submit" size="sm" disabled={pending || !parsed?.ok}>Log <CornerDownLeft className="size-3" /></Button>
      </form>
      {parsed && (
        <div className="mt-2 border-t border-dashed pt-2 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          {parsed.ok && parsed.entry
            ? <>→ {fmt(parsed.entry.amount, currencyOf(parsed.entry.country))} · {parsed.entry.category}{parsed.entry.subCategory && ` / ${parsed.entry.subCategory}`} · “{parsed.entry.name}” · {parsed.entry.paidFromAccount} · {parsed.entry.country}</>
            : <span className="text-destructive">{parsed.error}</span>}
        </div>
      )}
    </div>
  );
}
