import { NextResponse, type NextRequest } from "next/server";
import { requireRole, requireUser } from "@/lib/auth";
import { ApiError, parseJson, parseSearchParams, withRoute } from "@/lib/http";
import { createOrderSchema, orderScopeSchema } from "@/lib/validations";
import { createOrder, listOrders } from "@/services/server/orders";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  const user = await requireUser();
  const { scope } = parseSearchParams(request, orderScopeSchema);

  if (user.role === "KITCHEN" && scope !== "active") {
    throw new ApiError(
      403,
      "A cozinha só pode consultar as comandas em andamento.",
      "FORBIDDEN",
    );
  }

  const orders = await listOrders(user.companyId, scope);
  return NextResponse.json({ orders });
});

export const POST = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN", "ATTENDANT");
  const input = await parseJson(request, createOrderSchema);
  const order = await createOrder(input, user);
  return NextResponse.json({ order }, { status: 201 });
});
