import { NextResponse, type NextRequest } from "next/server";
import QRCode from "qrcode";
import { getRequestBaseUrl } from "@/lib/app-url";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { getMenuConfigForQr } from "@/services/server/menu";

export const dynamic = "force-dynamic";

const QR_OPTIONS = {
  errorCorrectionLevel: "M" as const,
  margin: 2,
  width: 1024,
  color: { dark: "#111111", light: "#ffffff" },
};

export const GET = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const { slug } = await getMenuConfigForQr(user.companyId);
  const baseUrl = getRequestBaseUrl(request);
  const menuUrl = `${baseUrl.replace(/\/$/, "")}/cardapio/${slug}`;
  const format = request.nextUrl.searchParams.get("format") === "svg" ? "svg" : "png";
  const download = request.nextUrl.searchParams.get("download") === "1";

  if (format === "svg") {
    const svg = await QRCode.toString(menuUrl, { ...QR_OPTIONS, type: "svg" });
    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="cardapio-${slug}.svg"`,
      },
    });
  }

  const png = await QRCode.toBuffer(menuUrl, { ...QR_OPTIONS, type: "png" });
  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="cardapio-${slug}.png"`,
    },
  });
});
