import { NextResponse, type NextRequest } from "next/server";
import { ApiError, withRoute } from "@/lib/http";
import { WebhookService } from "@/services/server/webhooks";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ token: string }> };

export const POST = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const { token } = await params;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    throw new ApiError(400, "Payload do webhook inválido.", "INVALID_BODY");
  }
  const result = await WebhookService.handle(token, payload);
  return NextResponse.json(result);
});
