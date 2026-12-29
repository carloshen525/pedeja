import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/http";
import { toUserDTO, userPublicSelect } from "@/lib/mappers";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { REALTIME_EVENTS } from "@/lib/realtime";
import { disconnectUser, emitRealtime } from "@/lib/socket-server";
import {
  assertCanActivateUser,
  assertCanAddUser,
} from "@/services/server/plan-limits";
import type { CreateUserInput, UpdateUserInput, UserDTO } from "@/types/user";

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

function emitUsersUpdated(companyId: string): void {
  emitRealtime(
    REALTIME_EVENTS.USERS_UPDATED,
    { action: "updated" },
    { companyId },
  );
}

export async function listUsers(companyId: string): Promise<UserDTO[]> {
  const users = await prisma.user.findMany({
    where: { companyId, role: { not: "SUPER_ADMIN" } },
    select: userPublicSelect,
    orderBy: { name: "asc" },
  });
  return users.map(toUserDTO);
}

export async function createUser(
  companyId: string,
  input: CreateUserInput,
): Promise<UserDTO> {
  const conflict = await prisma.user.findUnique({
    where: { username: input.username },
    select: { id: true },
  });
  if (conflict) {
    throw new ApiError(409, "Este nome de usuário já está em uso.", "USERNAME_IN_USE");
  }

  const email = input.email ?? null;
  if (email) {
    const emailConflict = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (emailConflict) {
      throw new ApiError(409, "Este email já está em uso.", "EMAIL_IN_USE");
    }
  }

  await assertCanAddUser(companyId);

  try {
    const user = await prisma.user.create({
      data: {
        name: input.name,
        username: input.username,
        email,
        passwordHash: await hashPassword(input.password),
        role: input.role,
        active: input.active,
        companyId,
      },
      select: userPublicSelect,
    });
    const dto = toUserDTO(user);
    emitRealtime(
      REALTIME_EVENTS.USERS_UPDATED,
      { action: "created" },
      { companyId },
    );
    return dto;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(
        409,
        "Nome de usuário ou email já está em uso.",
        "USERNAME_IN_USE",
      );
    }
    throw error;
  }
}

export async function updateUser(
  companyId: string,
  userId: string,
  input: UpdateUserInput,
  actorId: string,
): Promise<UserDTO> {
  const target = await prisma.user.findFirst({
    where: { id: userId, companyId, role: { not: "SUPER_ADMIN" } },
    select: { id: true, role: true, active: true },
  });
  if (!target) {
    throw new ApiError(404, "Usuário não encontrado.", "USER_NOT_FOUND");
  }

  const nextRole = input.role ?? target.role;
  const nextActive = input.active ?? target.active;

  if (
    target.id === actorId &&
    (nextRole !== target.role || nextActive !== target.active)
  ) {
    throw new ApiError(
      422,
      "Você não pode alterar o próprio perfil nem desativar o seu usuário.",
      "SELF_CHANGE_FORBIDDEN",
    );
  }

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

  if (input.username !== undefined) {
    const conflict = await prisma.user.findFirst({
      where: { username: input.username, id: { not: userId } },
      select: { id: true },
    });
    if (conflict) {
      throw new ApiError(409, "Este nome de usuário já está em uso.", "USERNAME_IN_USE");
    }
  }

  if (input.email !== undefined && input.email !== null) {
    const conflict = await prisma.user.findFirst({
      where: { email: input.email, id: { not: userId } },
      select: { id: true },
    });
    if (conflict) {
      throw new ApiError(409, "Este email já está em uso.", "EMAIL_IN_USE");
    }
  }

  const data: Prisma.UserUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.username !== undefined) data.username = input.username;
  if (input.email !== undefined) data.email = input.email;
  if (input.role !== undefined) data.role = input.role;
  if (input.active !== undefined) data.active = input.active;
  if (input.password !== undefined) {
    data.passwordHash = await hashPassword(input.password);
  }

  try {
    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: userPublicSelect,
    });
    const dto = toUserDTO(user);

    if (userId !== actorId) {
      disconnectUser(userId);
    }
    emitUsersUpdated(companyId);
    return dto;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(
        409,
        "Nome de usuário ou email já está em uso.",
        "USERNAME_IN_USE",
      );
    }
    throw error;
  }
}
