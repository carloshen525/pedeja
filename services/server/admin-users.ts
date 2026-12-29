import { Prisma } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/lib/admin";
import { ApiError } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import type { TenantRole } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { REALTIME_EVENTS } from "@/lib/realtime";
import { disconnectUser, emitRealtime } from "@/lib/socket-server";
import { logAudit, type AuditActor } from "@/services/server/audit";
import { assertCanActivateUser } from "@/services/server/plan-limits";
import type { AdminUserDTO, PaginationDTO } from "@/types/admin";

const adminUserInclude = Prisma.validator<Prisma.UserInclude>()({
  company: { select: { id: true, name: true } },
});

type AdminUserRecord = Prisma.UserGetPayload<{
  include: typeof adminUserInclude;
}>;

function toAdminUserDTO(user: AdminUserRecord): AdminUserDTO {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role as TenantRole,
    active: user.active,
    lastAccessAt: user.lastAccessAt ? user.lastAccessAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    company: user.company ? { id: user.company.id, name: user.company.name } : null,
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export interface AdminUserListParams {
  page: number;
  pageSize: number;
  search?: string;
  companyId?: string;
  role?: string;
  status?: "ALL" | "ACTIVE" | "INACTIVE";
}

export async function listAdminUsers(
  params: AdminUserListParams,
): Promise<{ items: AdminUserDTO[]; pagination: PaginationDTO }> {
  const where: Prisma.UserWhereInput = {
    role: { not: "SUPER_ADMIN" },
  };

  if (params.companyId) where.companyId = params.companyId;
  if (params.role && params.role !== "ALL") {
    where.role = params.role as Prisma.EnumRoleFilter;
  }
  if (params.status === "ACTIVE") where.active = true;
  if (params.status === "INACTIVE") where.active = false;

  if (params.search) {
    const search = params.search;
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { username: { contains: search, mode: "insensitive" } },
      { company: { name: { contains: search, mode: "insensitive" } } },
    ];
  }

  const [total, users] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: adminUserInclude,
      orderBy: [{ active: "desc" }, { name: "asc" }],
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
  ]);

  return {
    items: users.map(toAdminUserDTO),
    pagination: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export interface UpdateAdminUserInput {
  name?: string;
  email?: string | null;
  role?: TenantRole;
  active?: boolean;
  password?: string;
}

export async function updateAdminUser(
  userId: string,
  input: UpdateAdminUserInput,
  actor: AuditActor,
): Promise<AdminUserDTO> {
  const target = await prisma.user.findFirst({
    where: { id: userId, role: { not: "SUPER_ADMIN" } },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      active: true,
      companyId: true,
    },
  });
  if (!target) {
    throw new ApiError(404, "Usuário não encontrado.", "USER_NOT_FOUND");
  }
  if (!target.companyId) {
    throw new ApiError(
      422,
      "Usuário sem empresa vinculada não pode ser gerenciado por aqui.",
      "NO_COMPANY",
    );
  }

  const companyId = target.companyId;
  const nextRole = (input.role ?? target.role) as TenantRole;
  const nextActive = input.active ?? target.active;
  const nextEmail = input.email !== undefined ? input.email : target.email;

  if (target.role === "ADMIN" && (nextRole !== "ADMIN" || !nextActive)) {
    const otherActiveAdmins = await prisma.user.count({
      where: {
        companyId,
        role: "ADMIN",
        active: true,
        id: { not: target.id },
      },
    });
    if (otherActiveAdmins === 0) {
      throw new ApiError(
        422,
        "É necessário manter pelo menos um administrador ativo na empresa.",
        "LAST_ADMIN",
      );
    }
  }

  if (!target.active && nextActive) {
    await assertCanActivateUser(companyId);
  }

  if (nextEmail && nextEmail !== target.email) {
    const conflict = await prisma.user.findFirst({
      where: { email: nextEmail, id: { not: userId } },
      select: { id: true },
    });
    if (conflict) {
      throw new ApiError(409, "Este email já está em uso.", "EMAIL_IN_USE");
    }
  }

  const data: Prisma.UserUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.email !== undefined) data.email = input.email;
  if (input.role !== undefined) data.role = input.role;
  if (input.active !== undefined) data.active = input.active;
  if (input.password !== undefined) {
    data.passwordHash = await hashPassword(input.password);
  }

  try {
    const updated = await prisma.user.update({
      where: { id: userId },
      data,
      include: adminUserInclude,
    });

    if (!updated.active || input.password !== undefined) {
      disconnectUser(userId);
    }

    emitRealtime(
      REALTIME_EVENTS.USERS_UPDATED,
      { action: "updated" },
      { companyId },
    );

    const changes: string[] = [];
    if (input.name !== undefined) changes.push("nome");
    if (input.email !== undefined) changes.push("email");
    if (input.role !== undefined) changes.push("permissão");
    if (input.active !== undefined) changes.push(input.active ? "ativado" : "bloqueado");
    if (input.password !== undefined) changes.push("senha redefinida");

    await logAudit({
      actor,
      companyId,
      action: AUDIT_ACTIONS.USER_UPDATED,
      entityType: "user",
      entityId: updated.id,
      description: `Usuário "${updated.name}" atualizado (${changes.join(", ") || "dados"}).`,
      metadata: {
        role: updated.role,
        active: updated.active,
      } satisfies Prisma.InputJsonObject,
    });

    return toAdminUserDTO(updated);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(409, "Este email já está em uso.", "EMAIL_IN_USE");
    }
    throw error;
  }
}
