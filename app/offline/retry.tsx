"use client";
import { Button } from "@/components/ui/button";
export function RetryButton() {
  return <Button size="lg" className="h-11 w-full" onClick={() => location.reload()}>Try again</Button>;
}
