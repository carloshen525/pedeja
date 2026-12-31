import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getRequestBaseUrl } from "@/lib/app-url";
import { parseJson, withRoute } from "@/lib/http";
import { sendMetaCapiEvent } from "@/services/server/meta-capi";

export const dynamic = "force-dynamic";

const eventSchema = z.object({
  eventName: z.enum(["PageView", "ViewContent", "Search", "Contact", "GenerateLead"]),
  eventId: z.string().trim().min(6).max(100),
  eventSourceUrl: z.string().trim().max(500).optional(),
  customData: z.record(z.unknown()).optional(),
  userData: z
    .object({
      fbp: z.string().trim().max(200).optional(),
      fbc: z.string().trim().max(200).optional(),
    })
    .optional(),
});

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export const POST = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const { slug } = await params;
  const payload = await parseJson(request, eventSchema);
  const forwardedFor = request.headers.get("x-forwarded-for");
  const clientIp =
    forwardedFor?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    null;

  const result = await sendMetaCapiEvent({
    slug,
    payload,
    baseUrl: getRequestBaseUrl(request),
    clientIp,
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.json(result);
});
