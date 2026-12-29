import { NextResponse, type NextRequest } from "next/server";
import { updateAdminUserSchema } from "@/lib/admin-validations";
import { requireAdmin } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updateAdminUser } from "@/services/server/admin-users";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const input = await parseJson(request, updateAdminUserSchema);
  const user = await updateAdminUser(id, input, admin);
  return NextResponse.json({ user });
});
