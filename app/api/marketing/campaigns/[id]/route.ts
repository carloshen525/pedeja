import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updateCampaignSchema } from "@/lib/marketing-validations";
import { CampaignService } from "@/services/server/campaigns";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  const detail = await CampaignService.getDetail(user.companyId, id);
  return NextResponse.json(detail);
});

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  const input = await parseJson(request, updateCampaignSchema);
  const campaign = await CampaignService.update(user.companyId, id, input);
  return NextResponse.json({ campaign });
});

export const DELETE = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  await CampaignService.remove(user.companyId, id);
  return NextResponse.json({ ok: true });
});
