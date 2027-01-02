import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { getMarketingOverview } from "@/services/server/campaign-analytics";
import { CampaignService } from "@/services/server/campaigns";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const user = await requireRole("ADMIN");
  const [overview, recent] = await Promise.all([
    getMarketingOverview(user.companyId),
    CampaignService.list(user.companyId, { page: 1, pageSize: 5 }),
  ]);
  return NextResponse.json({
    overview: { ...overview, recentCampaigns: recent.items },
  });
});
