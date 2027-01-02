import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { WhatsAppService } from "@/services/server/whatsapp";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export const POST = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  const summary = await WhatsAppService.sync(user.companyId, id);
  const instances = await WhatsAppService.list(user.companyId);
  return NextResponse.json({ summary, instances });
});
