import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updateOrderStatusSchema } from "@/lib/validations";
import { changeOrderStatus } from "@/services/server/orders";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const user = await requireRole("ADMIN", "ATTENDANT", "KITCHEN");
  const { id } = await params;
  const { status } = await parseJson(request, updateOrderStatusSchema);
  const order = await changeOrderStatus(id, status, user);
  return NextResponse.json({ order });
});
