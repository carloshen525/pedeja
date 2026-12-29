import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { createCategorySchema } from "@/lib/validations";
import { createCategory, listCategories } from "@/services/server/catalog";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const user = await requireRole("ADMIN", "ATTENDANT");
  const categories = await listCategories(user.companyId);
  return NextResponse.json({ categories });
});

export const POST = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const { name } = await parseJson(request, createCategorySchema);
  const category = await createCategory(user.companyId, name);
  return NextResponse.json({ category }, { status: 201 });
});
