import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { ContactService } from "@/services/server/contacts";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export const GET = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  const detail = await ContactService.getDetail(user.companyId, id);
  return NextResponse.json(detail);
});
