import { NextResponse, type NextRequest } from "next/server";
import { parseCompanyFormData } from "@/lib/admin-form";
import { companyListQuerySchema, createCompanySchema } from "@/lib/admin-validations";
import { requireAdmin } from "@/lib/auth";
import { parseData, parseJson, parseSearchParams, withRoute } from "@/lib/http";
import { createCompany, listCompanies } from "@/services/server/companies";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  await requireAdmin();
  const query = parseSearchParams(request, companyListQuerySchema);
  const result = await listCompanies(query);
  return NextResponse.json(result);
});

export const POST = withRoute(async (request: NextRequest) => {
  const admin = await requireAdmin();
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const { data, logoFile } = await parseCompanyFormData(request);
    const input = parseData(createCompanySchema, data);
    const company = await createCompany(input, { logoFile, actor: admin });
    return NextResponse.json({ company }, { status: 201 });
  }

  const input = await parseJson(request, createCompanySchema);
  const company = await createCompany(input, { actor: admin });
  return NextResponse.json({ company }, { status: 201 });
});
