import type { Metadata } from "next";
import { ComparisonView } from "@/components/marketing/comparison-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Comparação de campanhas — Marketing Inteligente",
};

export default async function ComparisonPage() {
  await requirePageRole(["ADMIN"]);
  return <ComparisonView />;
}
