import type { Metadata } from "next";
import { CampaignDetailView } from "@/components/marketing/campaign-detail-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detalhes da campanha — Marketing Inteligente",
};

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePageRole(["ADMIN"]);
  const { id } = await params;
  return <CampaignDetailView campaignId={id} />;
}
