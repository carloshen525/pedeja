import { readFile, stat } from "node:fs/promises";
import { NextResponse, type NextRequest } from "next/server";
import { resolveStoredUploadPath } from "@/services/server/product-images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { path: segments } = await params;
  const filePath = resolveStoredUploadPath(segments);

  if (!filePath) {
    return new NextResponse("Imagem não encontrada.", { status: 404 });
  }

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      return new NextResponse("Imagem não encontrada.", { status: 404 });
    }

    const buffer = await readFile(filePath);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "Content-Disposition": "inline",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("[uploads] Falha ao ler imagem:", error);
    }
    return new NextResponse("Imagem não encontrada.", { status: 404 });
  }
}
