import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updateWhatsAppInstanceSchema } from "@/lib/marketing-validations";
import { WhatsAppService } from "@/services/server/whatsapp";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  const input = await parseJson(request, updateWhatsAppInstanceSchema);
  const instance = await WhatsAppService.update(user.companyId, id, input);
  return NextResponse.json({ instance });
});

export const DELETE = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  await WhatsAppService.remove(user.companyId, id);
  return NextResponse.json({ ok: true });
});
