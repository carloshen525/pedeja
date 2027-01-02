import type { Metadata } from "next";
import { MarketingOverviewView } from "@/components/marketing/marketing-overview-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketing Inteligente",
};

export default async function MarketingPage() {
  await requirePageRole(["ADMIN"]);
  return <MarketingOverviewView />;
}
