import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updateCampaignTemplateSchema } from "@/lib/marketing-validations";
import { CampaignTemplateService } from "@/services/server/campaign-templates";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  const input = await parseJson(request, updateCampaignTemplateSchema);
  const template = await CampaignTemplateService.update(user.companyId, id, input);
  return NextResponse.json({ template });
});

export const DELETE = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  await CampaignTemplateService.remove(user.companyId, id);
  return NextResponse.json({ ok: true });
});
