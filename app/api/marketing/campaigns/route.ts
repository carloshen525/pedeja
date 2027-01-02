import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, parseSearchParams, withRoute } from "@/lib/http";
import {
  campaignListQuerySchema,
  createCampaignSchema,
} from "@/lib/marketing-validations";
import { CampaignService } from "@/services/server/campaigns";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const query = parseSearchParams(request, campaignListQuerySchema);
  const result = await CampaignService.list(user.companyId, {
    page: query.page,
    pageSize: query.pageSize,
    status: query.status,
    search: query.search,
  });
  return NextResponse.json(result);
});

export const POST = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const input = await parseJson(request, createCampaignSchema);
  const campaign = await CampaignService.create(user.companyId, input);
  return NextResponse.json({ campaign }, { status: 201 });
});
