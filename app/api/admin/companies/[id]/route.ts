import { NextResponse, type NextRequest } from "next/server";
import { parseCompanyFormData } from "@/lib/admin-form";
import { updateCompanySchema } from "@/lib/admin-validations";
import { requireAdmin } from "@/lib/auth";
import { parseData, parseJson, withRoute } from "@/lib/http";
import { getCompanyDetail, updateCompany } from "@/services/server/companies";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const GET = withRoute<RouteContext>(async (_request, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const company = await getCompanyDetail(id);
  return NextResponse.json({ company });
});

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const { data, logoFile, removeLogo } = await parseCompanyFormData(request);
    const input = parseData(
      updateCompanySchema,
      removeLogo ? { ...data, removeLogo: true } : data,
    );
    const company = await updateCompany(id, input, { logoFile, actor: admin });
    return NextResponse.json({ company });
  }

  const input = await parseJson(request, updateCompanySchema);
  const company = await updateCompany(id, input, { actor: admin });
  return NextResponse.json({ company });
});
