import type { Prisma } from "@prisma/client";
import { auditActionLabel } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { emitAdminActivity } from "@/lib/socket-server";
import type { AuditLogDTO, PaginationDTO } from "@/types/admin";

export interface AuditActor {
  id: string;
  name: string;
  email?: string | null;
}

export interface LogAuditInput {
  actor: AuditActor;
  companyId?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  description?: string | null;
  metadata?: Prisma.InputJsonValue;
}

const auditLogInclude = {
  company: { select: { id: true, name: true } },
} satisfies Prisma.AuditLogInclude;

type AuditLogWithCompany = Prisma.AuditLogGetPayload<{
  include: typeof auditLogInclude;
}>;

function toAuditLogDTO(log: AuditLogWithCompany): AuditLogDTO {
  return {
    id: log.id,
    companyId: log.companyId,
    companyName: log.company?.name ?? null,
    actorUserId: log.actorUserId,
    actorName: log.actorName,
    actorEmail: log.actorEmail,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    description: log.description,
    createdAt: log.createdAt.toISOString(),
  };
}

export async function logAudit(input: LogAuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: input.actor.id,
        actorName: input.actor.name,
        actorEmail: input.actor.email ?? null,
        companyId: input.companyId ?? null,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        description: input.description ?? null,
        metadata: input.metadata,
      },
    });
    emitAdminActivity("audit", input.companyId ?? null);
  } catch (error) {
    console.error("[audit] Falha ao registrar log administrativo:", error);
  }
}

export interface AuditLogListParams {
  page: number;
  pageSize: number;
  search?: string;
  action?: string;
  companyId?: string;
}

export async function listAuditLogs(
  params: AuditLogListParams,
): Promise<{ items: AuditLogDTO[]; pagination: PaginationDTO }> {
  const where: Prisma.AuditLogWhereInput = {};

  if (params.action) where.action = params.action;
  if (params.companyId) where.companyId = params.companyId;
  if (params.search) {
    const search = params.search;
    where.OR = [
      { actorName: { contains: search, mode: "insensitive" } },
      { actorEmail: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { action: { contains: search, mode: "insensitive" } },
      { company: { name: { contains: search, mode: "insensitive" } } },
    ];
  }

  const [total, logs] = await prisma.$transaction([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: auditLogInclude,
      orderBy: { createdAt: "desc" },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
  ]);

  return {
    items: logs.map(toAuditLogDTO),
    pagination: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export async function getRecentAuditLogs(
  limit: number,
  companyId?: string,
): Promise<AuditLogDTO[]> {
  const logs = await prisma.auditLog.findMany({
    where: companyId ? { companyId } : undefined,
    include: auditLogInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return logs.map(toAuditLogDTO);
}

export function auditActionDescription(action: string): string {
  return auditActionLabel(action);
}
