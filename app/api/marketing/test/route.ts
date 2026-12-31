import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import {
  getMarketingConfig,
  testMarketingIntegration,
} from "@/services/server/marketing";

export const dynamic = "force-dynamic";

export const POST = withRoute(async () => {
  const user = await requireRole("ADMIN");
  const result = await testMarketingIntegration(user.companyId);
  const config = await getMarketingConfig(user.companyId);
  return NextResponse.json({ result, config });
});
