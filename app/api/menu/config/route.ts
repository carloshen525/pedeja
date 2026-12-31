import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseData, withRoute } from "@/lib/http";
import { parseMenuFormData } from "@/lib/menu-form";
import { updateMenuConfigSchema } from "@/lib/menu-validations";
import { getAdminMenuConfig, updateMenuConfig } from "@/services/server/menu";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const user = await requireRole("ADMIN");
  const result = await getAdminMenuConfig(user.companyId);
  return NextResponse.json(result);
});

export const PATCH = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const { data, logoFile, bannerFile, faviconFile } = await parseMenuFormData(request);
    const input = parseData(updateMenuConfigSchema, data);
    const result = await updateMenuConfig(user.companyId, input, {
      logoFile,
      bannerFile,
      faviconFile,
    });
    return NextResponse.json(result);
  }

  const input = parseData(updateMenuConfigSchema, await request.json().catch(() => null));
  const result = await updateMenuConfig(user.companyId, input);
  return NextResponse.json(result);
});
