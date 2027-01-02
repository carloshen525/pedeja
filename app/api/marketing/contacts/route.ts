import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseSearchParams, withRoute } from "@/lib/http";
import { contactsListQuerySchema } from "@/lib/marketing-validations";
import { ContactService } from "@/services/server/contacts";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const query = parseSearchParams(request, contactsListQuerySchema);
  const result = await ContactService.list(user.companyId, {
    page: query.page,
    pageSize: query.pageSize,
    search: query.search,
    source: query.source,
  });
  return NextResponse.json(result);
});
