import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updateUserSchema } from "@/lib/validations";
import { updateUser } from "@/services/server/users";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const actor = await requireRole("ADMIN");
  const { id } = await params;
  const input = await parseJson(request, updateUserSchema);
  const user = await updateUser(actor.companyId, id, input, actor.id);
  return NextResponse.json({ user });
});
