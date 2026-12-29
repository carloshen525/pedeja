import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { addOrderItemSchema } from "@/lib/validations";
import { addOrderItem } from "@/services/server/orders";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const POST = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const user = await requireRole("ADMIN", "ATTENDANT");
  const { id } = await params;
  const input = await parseJson(request, addOrderItemSchema);
  const order = await addOrderItem(id, input, user);
  return NextResponse.json({ order }, { status: 201 });
});
