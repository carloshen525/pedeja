import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCompanyBlockReason } from "@/lib/company";
import { ApiError } from "@/lib/http";
import {
  getHomeForRole,
  type Role,
  type TenantRole,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_SESSION_COOKIE,
  SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/session";
import type { SessionUser } from "@/types/user";

export interface AuthenticatedUser {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: TenantRole;
  active: boolean;
  companyId: string;
  companyName: string;
  impersonating: boolean;
  actorName: string | null;
}

export interface AdminUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: "SUPER_ADMIN";
  active: boolean;
}

export function toSessionUser(user: AuthenticatedUser): SessionUser {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    active: user.active,
    companyId: user.companyId,
    companyName: user.companyName,
    impersonating: user.impersonating,
    actorName: user.actorName,
  };
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session || session.surface === "admin") return null;

  if (session.surface === "impersonation") {
    if (!session.companyId) return null;

    const [master, company] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          role: true,
          active: true,
        },
      }),
      prisma.company.findUnique({
        where: { id: session.companyId },
        select: { id: true, name: true },
      }),
    ]);

    if (
      !master ||
      !master.active ||
      master.role !== "SUPER_ADMIN" ||
      !company
    ) {
      return null;
    }

    return {
      id: master.id,
      name: master.name,
      username: master.username,
      email: master.email,
      role: "ADMIN",
      active: true,
      companyId: company.id,
      companyName: company.name,
      impersonating: true,
      actorName: master.name,
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      active: true,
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

  if (
    !user ||
    !user.active ||
    user.role === "SUPER_ADMIN" ||
    !user.company
  ) {
    return null;
  }

  if (getCompanyBlockReason(user.company)) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role as TenantRole,
    active: user.active,
    companyId: user.company.id,
    companyName: user.company.name,
    impersonating: false,
    actorName: null,
  };
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new ApiError(401, "Sua sessão expirou. Entre novamente.", "UNAUTHORIZED");
  }
  return user;
}

export async function requireRole(...roles: Role[]): Promise<AuthenticatedUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    throw new ApiError(
      403,
      "Você não tem permissão para acessar este recurso.",
      "FORBIDDEN",
    );
  }
  return user;
}

export async function requirePageUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requirePageRole(roles: Role[]): Promise<AuthenticatedUser> {
  const user = await requirePageUser();
  if (!roles.includes(user.role)) {
    redirect(getHomeForRole(user.role));
  }
  return user;
}

export async function getCurrentAdmin(): Promise<AdminUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (
    !session ||
    session.surface !== "admin" ||
    session.role !== "SUPER_ADMIN"
  ) {
    return null;
  }

  const admin = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      active: true,
    },
  });

  if (!admin || !admin.active || admin.role !== "SUPER_ADMIN" || !admin.email) {
    return null;
  }

  return {
    id: admin.id,
    name: admin.name,
    username: admin.username,
    email: admin.email,
    role: "SUPER_ADMIN",
    active: true,
  };
}

export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new ApiError(
      401,
      "Sessão administrativa expirada. Entre novamente no Painel Master.",
      "ADMIN_UNAUTHORIZED",
    );
  }
  return admin;
}

export async function requireAdminPage(): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
