import { NextResponse } from "next/server";
import { requireUser, toSessionUser } from "@/lib/auth";
import { withRoute } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  const user = await requireUser();
  return NextResponse.json({ user: toSessionUser(user) });
});
