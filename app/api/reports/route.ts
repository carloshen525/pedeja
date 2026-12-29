import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseSearchParams, withRoute } from "@/lib/http";
import { reportQuerySchema } from "@/lib/validations";
import { getReport, resolveReportRange } from "@/services/server/reports";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const query = parseSearchParams(request, reportQuerySchema);
  const range = resolveReportRange(query.from, query.to);
  const report = await getReport(user.companyId, range);
  return NextResponse.json({ report });
});
