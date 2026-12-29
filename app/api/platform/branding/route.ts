import { NextResponse } from "next/server";
import { withRoute } from "@/lib/http";
import { getPublicBranding } from "@/services/server/platform-settings";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const branding = await getPublicBranding();
  return NextResponse.json({ branding });
});
