"use client";
import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const fallback = () => <Skeleton className="h-64 w-full rounded-xl" />;
export const DonutCard = dynamic(() => import("./charts").then((m) => m.DonutCard), { ssr: false, loading: fallback });
export const AssetsVsDebtBar = dynamic(() => import("./charts").then((m) => m.AssetsVsDebtBar), { ssr: false, loading: fallback });
export const TrendChart = dynamic(() => import("./charts").then((m) => m.TrendChart), { ssr: false, loading: fallback });
