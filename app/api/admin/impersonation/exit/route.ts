import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { AUDIT_ACTIONS } from "@/lib/admin";
import { isSecureRequest, withRoute } from "@/lib/http";
import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/session";
import { logAudit } from "@/services/server/audit";

export const dynamic = "force-dynamic";

export const POST = withRoute(async (request: NextRequest) => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);

  const response = NextResponse.json({
    ok: true,
    redirectTo: "/admin/dashboard",
  });

  if (session?.surface === "impersonation") {
    await logAudit({
      actor: {
        id: session.userId,
        name: session.actorName ?? session.name,
      },
      companyId: session.companyId,
      action: AUDIT_ACTIONS.COMPANY_IMPERSONATION_EXITED,
      entityType: "company",
      entityId: session.companyId,
      description: `Retorno ao Painel Master após acesso administrativo${session.companyName ? ` em "${session.companyName}"` : ""}.`,
    });

    response.cookies.set(SESSION_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureRequest(request),
      path: "/",
      maxAge: 0,
    });
  }

  return response;
});
