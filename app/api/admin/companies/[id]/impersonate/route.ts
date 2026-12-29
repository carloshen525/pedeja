import { NextResponse, type NextRequest } from "next/server";
import { AUDIT_ACTIONS } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { isSecureRequest, withRoute } from "@/lib/http";
import {
  createSessionToken,
  IMPERSONATION_MAX_AGE_SECONDS,
  SESSION_COOKIE,
} from "@/lib/session";
import { logAudit } from "@/services/server/audit";
import { getCompanyForImpersonation } from "@/services/server/companies";

export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export const POST = withRoute<RouteContext>(async (request: NextRequest, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const company = await getCompanyForImpersonation(id);

  const token = await createSessionToken({
    userId: admin.id,
    username: admin.username,
    name: admin.name,
    role: "ADMIN",
    surface: "impersonation",
    companyId: company.id,
    companyName: company.name,
    actorName: admin.name,
    expiresInSeconds: IMPERSONATION_MAX_AGE_SECONDS,
  });

  await logAudit({
    actor: admin,
    companyId: company.id,
    action: AUDIT_ACTIONS.COMPANY_IMPERSONATED,
    entityType: "company",
    entityId: company.id,
    description: `Acesso administrativo ao ambiente de "${company.name}".`,
  });

  const response = NextResponse.json({
    redirectTo: "/dashboard",
    company: { id: company.id, name: company.name },
  });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: IMPERSONATION_MAX_AGE_SECONDS,
  });
  return response;
});
