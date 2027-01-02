import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { getCampaignInsights } from "@/services/server/campaign-analytics";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const user = await requireRole("ADMIN");
  const insights = await getCampaignInsights(user.companyId);
  return NextResponse.json({ insights });
});
