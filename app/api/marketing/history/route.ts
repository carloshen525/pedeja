import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseSearchParams, withRoute } from "@/lib/http";
import { historyQuerySchema } from "@/lib/marketing-validations";
import { getCampaignHistory } from "@/services/server/campaign-analytics";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const query = parseSearchParams(request, historyQuerySchema);
  const history = await getCampaignHistory(user.companyId, {
    page: query.page,
    pageSize: query.pageSize,
    campaignId: query.campaignId,
    status: query.status,
    search: query.search,
  });
  return NextResponse.json(history);
});
