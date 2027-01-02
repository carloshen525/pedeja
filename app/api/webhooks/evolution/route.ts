import { NextResponse, type NextRequest } from "next/server";
import { ApiError, withRoute } from "@/lib/http";
import { WebhookService } from "@/services/server/webhooks";

export const dynamic = "force-dynamic";

async function readPayload(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "Payload do webhook inválido.", "INVALID_BODY");
  }
}

export const POST = withRoute(async (request: NextRequest) => {
  const token =
    request.nextUrl.searchParams.get("token") ??
    request.headers.get("x-webhook-token") ??
    "";
  if (!token.trim()) {
    throw new ApiError(404, "Webhook não encontrado.", "WEBHOOK_NOT_FOUND");
  }
  const payload = await readPayload(request);
  const result = await WebhookService.handle(token.trim(), payload);
  return NextResponse.json(result);
});
