import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { getDashboard } from "@/services/server/dashboard";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const user = await requireRole("ADMIN", "ATTENDANT", "CASHIER");
  const dashboard = await getDashboard(user.companyId);
  return NextResponse.json({ dashboard });
});
