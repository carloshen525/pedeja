import { NextResponse, type NextRequest } from "next/server";
import { getRequestBaseUrl } from "@/lib/app-url";
import { recordShortLinkClick } from "@/services/server/campaign-tracking";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ code: string }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  const { code } = await params;
  const cid = request.nextUrl.searchParams.get("cid");
  try {
    const result = await recordShortLinkClick(code, cid, {
      userAgent: request.headers.get("user-agent"),
      referrer: request.headers.get("referer"),
      url: request.url,
    });
    if (!result) {
      return new NextResponse("Link de campanha não encontrado.", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return NextResponse.redirect(
      new URL(result.redirectUrl, getRequestBaseUrl(request)),
      302,
    );
  } catch (error) {
    console.error("[tracking] Falha ao registrar clique:", error);
    return NextResponse.redirect(new URL("/", getRequestBaseUrl(request)), 302);
  }
}
