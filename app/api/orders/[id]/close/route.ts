import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { closeOrderSchema } from "@/lib/validations";
import { closeOrder } from "@/services/server/orders";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const POST = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const user = await requireRole("ADMIN", "CASHIER");
  const { id } = await params;
  const { paymentMethod } = await parseJson(request, closeOrderSchema);
  const order = await closeOrder(id, paymentMethod, user);
  return NextResponse.json({ order });
});
