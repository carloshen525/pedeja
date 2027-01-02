import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { WhatsAppService } from "@/services/server/whatsapp";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  const instance = await WhatsAppService.refreshStatus(user.companyId, id);
  return NextResponse.json({ instance });
});
