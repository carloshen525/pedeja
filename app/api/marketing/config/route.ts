import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { parseJson, withRoute } from "@/lib/http";
import { updateMarketingConfigSchema } from "@/lib/menu-validations";
import {
  getMarketingConfig,
  updateMarketingConfig,
} from "@/services/server/marketing";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const user = await requireRole("ADMIN");
  const config = await getMarketingConfig(user.companyId);
  return NextResponse.json({ config });
});

export const PATCH = withRoute(async (request: NextRequest) => {
  const user = await requireRole("ADMIN");
  const input = await parseJson(request, updateMarketingConfigSchema);
  const config = await updateMarketingConfig(user.companyId, input);
  return NextResponse.json({ config });
});
