import { NextResponse, type NextRequest } from "next/server";
import { requireRole, requireUser } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updateOrderSchema } from "@/lib/validations";
import { getOrderById, updateOrderDetails } from "@/services/server/orders";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const GET = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireUser();
  const { id } = await params;
  const order = await getOrderById(id, user.companyId);
  return NextResponse.json({ order });
});

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const user = await requireRole("ADMIN", "ATTENDANT");
  const { id } = await params;
  const input = await parseJson(request, updateOrderSchema);
  const order = await updateOrderDetails(id, input, user);
  return NextResponse.json({ order });
});
