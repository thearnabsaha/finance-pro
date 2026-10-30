"use client";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { allMonths, monthLabel, resolveMonth } from "@/lib/month";

export function MonthSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const months = allMonths();
  const m = resolveMonth(sp.get("m") ?? undefined);
  const i = months.indexOf(m);
  const go = (v: string) => {
    const p = new URLSearchParams(sp.toString());
    p.set("m", v);
    router.push(`${pathname}?${p.toString()}`);
  };
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Button variant="ghost" size="icon-sm" className="hidden sm:inline-flex" aria-label="Previous month" disabled={i <= 0} onClick={() => go(months[i - 1])}>
        <ChevronLeft className="size-4" strokeWidth={1.5} />
      </Button>
      <Select value={m} onValueChange={go}>
        <SelectTrigger size="sm" className="w-auto min-w-[104px] shrink-0 gap-1.5 justify-between whitespace-nowrap font-mono text-xs" aria-label="Month">
          <SelectValue className="line-clamp-none overflow-visible">{monthLabel(m, false).replace(/ (\d\d)$/, " 20$1")}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {months.map((x) => (
            <SelectItem key={x} value={x} className="font-mono text-xs">{monthLabel(x, true)}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button variant="ghost" size="icon-sm" className="hidden sm:inline-flex" aria-label="Next month" disabled={i >= months.length - 1} onClick={() => go(months[i + 1])}>
        <ChevronRight className="size-4" strokeWidth={1.5} />
      </Button>
    </div>
  );
}
