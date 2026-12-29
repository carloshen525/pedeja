import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUDIT_ACTIONS } from "@/lib/admin";
import { isSecureRequest, withRoute } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/session";
import { logAudit } from "@/services/server/audit";

export const dynamic = "force-dynamic";

export const POST = withRoute(async (request) => {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);

  if (session && session.surface === "admin" && session.role === "SUPER_ADMIN") {
    const admin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, name: true, email: true, role: true },
    });
    if (admin && admin.role === "SUPER_ADMIN") {
      await logAudit({
        actor: { id: admin.id, name: admin.name, email: admin.email },
        action: AUDIT_ACTIONS.ADMIN_LOGOUT,
        entityType: "admin_session",
        entityId: admin.id,
        description: "Logout do Painel Master.",
      });
    }
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: 0,
  });
  return response;
});
