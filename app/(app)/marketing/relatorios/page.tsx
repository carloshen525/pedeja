import type { Metadata } from "next";
import { ReportsView } from "@/components/marketing/reports-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Relatórios — Marketing Inteligente",
};

export default async function ReportsPage() {
  await requirePageRole(["ADMIN"]);
  return <ReportsView />;
}
