import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { createUserSchema } from "@/lib/validations";
import { createUser, listUsers } from "@/services/server/users";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const actor = await requireRole("ADMIN");
  const users = await listUsers(actor.companyId);
  return NextResponse.json({ users });
});

export const POST = withRoute(async (request: NextRequest) => {
  const actor = await requireRole("ADMIN");
  const input = await parseJson(request, createUserSchema);
  const user = await createUser(actor.companyId, input);
  return NextResponse.json({ user }, { status: 201 });
});
