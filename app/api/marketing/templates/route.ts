import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { createCampaignTemplateSchema } from "@/lib/marketing-validations";
import { CampaignTemplateService } from "@/services/server/campaign-templates";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const user = await requireRole("ADMIN");
  const templates = await CampaignTemplateService.list(user.companyId);
  return NextResponse.json({ templates });
});

export const POST = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const input = await parseJson(request, createCampaignTemplateSchema);
  const template = await CampaignTemplateService.create(user.companyId, input);
  return NextResponse.json({ template }, { status: 201 });
});
