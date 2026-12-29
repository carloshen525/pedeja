import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import { listCompanyOptions } from "@/services/server/companies";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  await requireAdmin();
  const companies = await listCompanyOptions();
  return NextResponse.json({ companies });
});
