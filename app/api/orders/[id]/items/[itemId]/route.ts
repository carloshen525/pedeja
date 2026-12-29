import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updateOrderItemSchema } from "@/lib/validations";
import { removeOrderItem, updateOrderItem } from "@/services/server/orders";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string; itemId: string }>;
};

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const user = await requireRole("ADMIN", "ATTENDANT");
  const { id, itemId } = await params;
  const input = await parseJson(request, updateOrderItemSchema);
  const order = await updateOrderItem(id, itemId, input, user);
  return NextResponse.json({ order });
});

export const DELETE = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN", "ATTENDANT");
  const { id, itemId } = await params;
  const order = await removeOrderItem(id, itemId, user);
  return NextResponse.json({ order });
});
