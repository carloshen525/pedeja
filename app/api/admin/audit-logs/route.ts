import { NextResponse, type NextRequest } from "next/server";
import { auditLogQuerySchema } from "@/lib/admin-validations";
import { requireAdmin } from "@/lib/auth";
import { parseSearchParams, withRoute } from "@/lib/http";
import { listAuditLogs } from "@/services/server/audit";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  await requireAdmin();
  const query = parseSearchParams(request, auditLogQuerySchema);
  const result = await listAuditLogs(query);
  return NextResponse.json(result);
});
