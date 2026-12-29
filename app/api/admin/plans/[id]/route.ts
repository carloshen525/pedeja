import { NextResponse, type NextRequest } from "next/server";
import { updatePlanSchema } from "@/lib/admin-validations";
import { requireAdmin } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updatePlan } from "@/services/server/plans";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const input = await parseJson(request, updatePlanSchema);
  const plan = await updatePlan(id, input, admin);
  return NextResponse.json({ plan });
});
