import { NextResponse } from "next/server";
import { toSessionUser } from "@/lib/auth";
import { getCompanyBlockReason } from "@/lib/company";
import { ApiError, isSecureRequest, parseJson, withRoute } from "@/lib/http";
import { verifyPassword } from "@/lib/password";
import type { TenantRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/session";
import { loginSchema } from "@/lib/validations";

export const dynamic = "force-dynamic";

export const POST = withRoute(async (request) => {
  const { username, password } = await parseJson(request, loginSchema);

  const user = await prisma.user.findUnique({
    where: { username },
    include: {
      company: {
        select: {
          id: true,
          name: true,
          status: true,
          subscriptionStatus: true,
          subscriptionEndDate: true,
        },
      },
    },
  });

  if (!user || !user.active) {
    throw new ApiError(401, "Usuário ou senha inválidos.", "INVALID_CREDENTIALS");
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);
  if (!passwordMatches) {
    throw new ApiError(401, "Usuário ou senha inválidos.", "INVALID_CREDENTIALS");
  }

  if (user.role === "SUPER_ADMIN") {
    throw new ApiError(
      403,
      "Este acesso é exclusivo do Painel Master. Use a área administrativa.",
      "USE_ADMIN_LOGIN",
    );
  }

  if (!user.company) {
    throw new ApiError(
      403,
      "Seu usuário não está vinculado a uma empresa. Fale com o suporte.",
      "NO_COMPANY",
    );
  }

  const blockReason = getCompanyBlockReason(user.company);
  if (blockReason) {
    throw new ApiError(403, blockReason, "COMPANY_BLOCKED");
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { lastAccessAt: now },
    }),
    prisma.company.update({
      where: { id: user.company.id },
      data: { lastAccessAt: now },
    }),
  ]);

  const role = user.role as TenantRole;
  const token = await createSessionToken({
    userId: user.id,
    username: user.username,
    name: user.name,
    role,
    surface: "tenant",
    companyId: user.company.id,
    companyName: user.company.name,
  });

  const sessionUser = toSessionUser({
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role,
    active: true,
    companyId: user.company.id,
    companyName: user.company.name,
    impersonating: false,
    actorName: null,
  });

  const response = NextResponse.json({ user: sessionUser });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureRequest(request),
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return response;
});
