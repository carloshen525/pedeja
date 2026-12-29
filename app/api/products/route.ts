import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseData, parseJson, withRoute } from "@/lib/http";
import { parseProductFormData } from "@/lib/product-form";
import { createProductSchema } from "@/lib/validations";
import { createProduct, listProducts } from "@/services/server/catalog";

export const dynamic = "force-dynamic";

export const GET = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN", "ATTENDANT");
  const includeInactive =
    user.role === "ADMIN" && request.nextUrl.searchParams.get("all") === "1";
  const products = await listProducts(user.companyId, { includeInactive });
  return NextResponse.json({ products });
});

export const POST = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const { data, imageFile } = await parseProductFormData(request);
    const input = parseData(createProductSchema, data);
    const product = await createProduct(user.companyId, input, { imageFile });
    return NextResponse.json({ product }, { status: 201 });
  }

  const input = await parseJson(request, createProductSchema);
  const product = await createProduct(user.companyId, input);
  return NextResponse.json({ product }, { status: 201 });
});
