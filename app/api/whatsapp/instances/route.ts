import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { getRequestBaseUrl } from "@/lib/app-url";
import { parseJson, withRoute } from "@/lib/http";
import { createWhatsAppInstanceSchema } from "@/lib/marketing-validations";
import { WhatsAppService } from "@/services/server/whatsapp";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const user = await requireRole("ADMIN");
  const instances = await WhatsAppService.list(user.companyId);
  return NextResponse.json({ instances });
});

export const POST = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const input = await parseJson(request, createWhatsAppInstanceSchema);
  const instance = await WhatsAppService.create(
    user.companyId,
    input,
    getRequestBaseUrl(request),
  );
  return NextResponse.json({ instance }, { status: 201 });
});
