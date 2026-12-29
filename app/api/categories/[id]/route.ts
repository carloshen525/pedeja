import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { deleteCategory } from "@/services/server/catalog";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const DELETE = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  await deleteCategory(user.companyId, id);
  return NextResponse.json({ ok: true });
});
