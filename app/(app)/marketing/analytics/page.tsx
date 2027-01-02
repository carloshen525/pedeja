import type { Metadata } from "next";
import { MarketingView } from "@/components/marketing/marketing-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Marketing e Analytics",
};

export default async function MarketingAnalyticsPage() {
  await requirePageRole(["ADMIN"]);
  return <MarketingView />;
}
