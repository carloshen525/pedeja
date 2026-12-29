import { NextResponse } from "next/server";
import { AUDIT_ACTIONS } from "@/lib/admin";
import { adminLoginSchema } from "@/lib/admin-validations";
import { ApiError, isSecureRequest, parseJson, withRoute } from "@/lib/http";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  ADMIN_SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/session";
import { logAudit } from "@/services/server/audit";
import type { AdminSessionUser } from "@/types/admin";

export const dynamic = "force-dynamic";

export const POST = withRoute(async (request) => {
  const { email, password } = await parseJson(request, adminLoginSchema);

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.active || user.role !== "SUPER_ADMIN" || !user.email) {
    throw new ApiError(401, "Email ou senha inválidos.", "INVALID_ADMIN_CREDENTIALS");
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);
  if (!passwordMatches) {
    throw new ApiError(401, "Email ou senha inválidos.", "INVALID_ADMIN_CREDENTIALS");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastAccessAt: new Date() },
  });

  const token = await createSessionToken({
    userId: user.id,
    username: user.username,
    name: user.name,
    role: "SUPER_ADMIN",
    surface: "admin",
  });

  await logAudit({
    actor: { id: user.id, name: user.name, email: user.email },
    action: AUDIT_ACTIONS.ADMIN_LOGIN,
    entityType: "admin_session",
    entityId: user.id,
    description: "Login no Painel Master.",
  });

  const sessionUser: AdminSessionUser = {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: "SUPER_ADMIN",
  };

  const response = NextResponse.json({ user: sessionUser });
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return response;
});
