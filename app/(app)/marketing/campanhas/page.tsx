import type { Metadata } from "next";
import { CampaignsView } from "@/components/marketing/campaigns-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Campanhas — Marketing Inteligente",
};

export default async function CampaignsPage() {
  await requirePageRole(["ADMIN"]);
  return <CampaignsView />;
}
