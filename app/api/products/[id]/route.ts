import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseData, parseJson, withRoute } from "@/lib/http";
import { parseProductFormData } from "@/lib/product-form";
import { updateProductSchema } from "@/lib/validations";
import { deleteProduct, updateProduct } from "@/services/server/catalog";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const PATCH = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const { data, imageFile, removeImage } = await parseProductFormData(request);
    const input = parseData(
      updateProductSchema,
      removeImage ? { ...data, removeImage: true } : data,
    );
    const product = await updateProduct(user.companyId, id, input, { imageFile });
    return NextResponse.json({ product });
  }

  const input = await parseJson(request, updateProductSchema);
  const product = await updateProduct(user.companyId, id, input);
  return NextResponse.json({ product });
});

export const DELETE = withRoute<RouteContext>(async (_request, { params }) => {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  await deleteProduct(user.companyId, id);
  return NextResponse.json({ ok: true });
});
