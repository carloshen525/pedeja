import { NextResponse, type NextRequest } from "next/server";
import { createPlanSchema } from "@/lib/admin-validations";
import { requireAdmin } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { createPlan, listPlans } from "@/services/server/plans";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  await requireAdmin();
  const plans = await listPlans();
  return NextResponse.json({ plans });
});

export const POST = withRoute(async (request: NextRequest) => {
  const admin = await requireAdmin();
  const input = await parseJson(request, createPlanSchema);
  const plan = await createPlan(input, admin);
  return NextResponse.json({ plan }, { status: 201 });
});
