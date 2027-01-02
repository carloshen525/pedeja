import { NextResponse, type NextRequest } from "next/server";
import { getRequestBaseUrl } from "@/lib/app-url";
import { parseJson, withRoute } from "@/lib/http";
import { trackingEventSchema } from "@/lib/marketing-validations";
import { prisma } from "@/lib/prisma";
import { recordTrackingEvent } from "@/services/server/campaign-tracking";
import { sendMetaCapiEvent } from "@/services/server/meta-capi";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ slug: string }> };

export const POST = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const { slug } = await params;
  const input = await parseJson(request, trackingEventSchema);

  const menu = await prisma.menuConfig.findUnique({
    where: { slug: slug.trim().toLowerCase() },
    select: { companyId: true },
  });
  if (!menu) {
    return NextResponse.json({ ok: true, recorded: false });
  }

  const result = await recordTrackingEvent({
    slug,
    event: input.event,
    campaignCode: input.campaignCode,
    cid: input.cid,
    productId: input.productId,
    productName: input.productName,
    category: input.category,
    value: input.value,
    durationSeconds: input.durationSeconds,
    source: input.source,
    sessionId: input.sessionId,
    meta: {
      userAgent: request.headers.get("user-agent"),
      referrer: request.headers.get("referer"),
      url: input.productName
        ? `${getRequestBaseUrl(request)}/cardapio/${slug}?campanha=${encodeURIComponent(input.campaignCode)}`
        : getRequestBaseUrl(request),
      source: input.source ?? null,
    },
  });

  if (input.event === "whatsapp_click") {
    void sendMetaCapiEvent({
      slug,
      payload: {
        eventName: "Contact",
        eventId: `contact_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
        customData: { company: slug, source: input.source ?? "whatsapp" },
      },
      baseUrl: getRequestBaseUrl(request),
      clientIp:
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        request.headers.get("x-real-ip") ||
        null,
      userAgent: request.headers.get("user-agent"),
    }).catch(() => undefined);
  }

  return NextResponse.json({ ok: true, ...result });
});
