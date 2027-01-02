import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseSearchParams, withRoute } from "@/lib/http";
import { dateRangeQuerySchema } from "@/lib/marketing-validations";
import { getCampaignComparison } from "@/services/server/campaign-analytics";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const query = parseSearchParams(request, dateRangeQuerySchema);
  const comparison = await getCampaignComparison(user.companyId, {
    from: query.from ?? null,
    to: query.to ?? null,
  });
  return NextResponse.json(comparison);
});
