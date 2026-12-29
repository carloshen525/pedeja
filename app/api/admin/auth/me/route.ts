import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { withRoute } from "@/lib/http";
import type { AdminSessionUser } from "@/types/admin";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const admin = await requireAdmin();
  const user: AdminSessionUser = {
    id: admin.id,
    name: admin.name,
    username: admin.username,
    email: admin.email,
    role: "SUPER_ADMIN",
  };
  return NextResponse.json({ user });
});
