import { NextResponse, type NextRequest } from "next/server";
import { adminUserListQuerySchema } from "@/lib/admin-validations";
import { requireAdmin } from "@/lib/auth";
import { parseSearchParams, withRoute } from "@/lib/http";
import { listAdminUsers } from "@/services/server/admin-users";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  await requireAdmin();
  const query = parseSearchParams(request, adminUserListQuerySchema);
  const result = await listAdminUsers(query);
  return NextResponse.json(result);
});
