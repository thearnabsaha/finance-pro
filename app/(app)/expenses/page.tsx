import type { Metadata } from "next";
import { LogPage } from "@/components/app/log-page";
import { resolveMonth } from "@/lib/month";
import type { PageProps } from "@/lib/view";

export const metadata: Metadata = { title: "Expense log" };
export default async function Page({ searchParams }: PageProps) {
  return <LogPage kind="expense" month={resolveMonth((await searchParams).m)} />;
}
