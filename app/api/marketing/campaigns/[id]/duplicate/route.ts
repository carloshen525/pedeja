import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { CampaignService } from "@/services/server/campaigns";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export const POST = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  const campaign = await CampaignService.duplicate(user.companyId, id);
  return NextResponse.json({ campaign }, { status: 201 });
});
