import type { Metadata } from "next";
import { HistoryView } from "@/components/marketing/history-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Histórico — Marketing Inteligente",
};

export default async function HistoryPage() {
  await requirePageRole(["ADMIN"]);
  return <HistoryView />;
}
