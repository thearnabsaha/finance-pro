import type { Metadata } from "next";
import { LogPage } from "@/components/app/log-page";
import { resolveMonth } from "@/lib/month";
import type { PageProps } from "@/lib/view";

export const metadata: Metadata = { title: "Income log" };
export default async function Page({ searchParams }: PageProps) {
  return <LogPage kind="income" month={resolveMonth((await searchParams).m)} />;
}
