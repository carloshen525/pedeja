import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { getAdminDashboard } from "@/services/server/admin-dashboard";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  await requireAdmin();
  const dashboard = await getAdminDashboard();
  return NextResponse.json({ dashboard });
});
