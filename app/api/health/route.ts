import { NextResponse } from "next/server";
import { withRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "up",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[health] Banco de dados indisponível:", error);
    return NextResponse.json(
      { status: "error", database: "down" },
      { status: 503 },
    );
  }
});
