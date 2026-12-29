import { Prisma } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/lib/admin";
import { ApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { emitAdminActivity } from "@/lib/socket-server";
import { logAudit, type AuditActor } from "@/services/server/audit";
import type { PlanDTO } from "@/types/admin";

const planInclude = Prisma.validator<Prisma.PlanInclude>()({
  _count: { select: { companies: true } },
});

type PlanWithCount = Prisma.PlanGetPayload<{ include: typeof planInclude }>;

function toPlanDTO(plan: PlanWithCount): PlanDTO {
  return {
    id: plan.id,
    name: plan.name,
    description: plan.description,
    monthlyPrice: Number(plan.monthlyPrice),
    maxUsers: plan.maxUsers,
    maxProducts: plan.maxProducts,
    features: plan.features,
    active: plan.active,
    companiesCount: plan._count.companies,
    createdAt: plan.createdAt.toISOString(),
    updatedAt: plan.updatedAt.toISOString(),
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function listPlans(): Promise<PlanDTO[]> {
  const plans = await prisma.plan.findMany({
    include: planInclude,
    orderBy: [{ monthlyPrice: "asc" }, { name: "asc" }],
  });
  return plans.map(toPlanDTO);
}

export interface CreatePlanInput {
  name: string;
  description?: string | null;
  monthlyPrice: number;
  maxUsers?: number | null;
  maxProducts?: number | null;
  features?: string[];
  active?: boolean;
}

export interface UpdatePlanInput {
  name?: string;
  description?: string | null;
  monthlyPrice?: number;
  maxUsers?: number | null;
  maxProducts?: number | null;
  features?: string[];
  active?: boolean;
}

export async function createPlan(
  input: CreatePlanInput,
  actor: AuditActor,
): Promise<PlanDTO> {
  const conflict = await prisma.plan.findFirst({
    where: { name: { equals: input.name, mode: "insensitive" } },
    select: { id: true },
  });
  if (conflict) {
    throw new ApiError(409, "Já existe um plano com este nome.", "PLAN_NAME_IN_USE");
  }

  try {
    const plan = await prisma.plan.create({
      data: {
        name: input.name,
        description: input.description ?? null,
        monthlyPrice: new Prisma.Decimal(input.monthlyPrice.toFixed(2)),
        maxUsers: input.maxUsers ?? null,
        maxProducts: input.maxProducts ?? null,
        features: input.features ?? [],
        active: input.active ?? true,
      },
      include: planInclude,
    });

    await logAudit({
      actor,
      action: AUDIT_ACTIONS.PLAN_CREATED,
      entityType: "plan",
      entityId: plan.id,
      description: `Plano "${plan.name}" criado.`,
      metadata: {
        planName: plan.name,
        monthlyPrice: input.monthlyPrice,
        maxUsers: input.maxUsers ?? null,
        maxProducts: input.maxProducts ?? null,
      } satisfies Prisma.InputJsonObject,
    });
    emitAdminActivity("plan.created", null);

    return toPlanDTO(plan);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(409, "Já existe um plano com este nome.", "PLAN_NAME_IN_USE");
    }
    throw error;
  }
}

export async function updatePlan(
  planId: string,
  input: UpdatePlanInput,
  actor: AuditActor,
): Promise<PlanDTO> {
  const existing = await prisma.plan.findUnique({
    where: { id: planId },
    select: { id: true, name: true },
  });
  if (!existing) {
    throw new ApiError(404, "Plano não encontrado.", "PLAN_NOT_FOUND");
  }

  if (input.name !== undefined) {
    const conflict = await prisma.plan.findFirst({
      where: {
        name: { equals: input.name, mode: "insensitive" },
        id: { not: planId },
      },
      select: { id: true },
    });
    if (conflict) {
      throw new ApiError(409, "Já existe um plano com este nome.", "PLAN_NAME_IN_USE");
    }
  }

  const data: Prisma.PlanUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.description !== undefined) data.description = input.description;
  if (input.monthlyPrice !== undefined) {
    data.monthlyPrice = new Prisma.Decimal(input.monthlyPrice.toFixed(2));
  }
  if (input.maxUsers !== undefined) data.maxUsers = input.maxUsers;
  if (input.maxProducts !== undefined) data.maxProducts = input.maxProducts;
  if (input.features !== undefined) data.features = input.features;
  if (input.active !== undefined) data.active = input.active;

  try {
    const plan = await prisma.plan.update({
      where: { id: planId },
      data,
      include: planInclude,
    });

    await logAudit({
      actor,
      action: AUDIT_ACTIONS.PLAN_UPDATED,
      entityType: "plan",
      entityId: plan.id,
      description: `Plano "${plan.name}" atualizado.`,
      metadata: {
        planName: plan.name,
        active: plan.active,
        monthlyPrice: Number(plan.monthlyPrice),
      } satisfies Prisma.InputJsonObject,
    });
    emitAdminActivity("plan.updated", null);

    return toPlanDTO(plan);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(409, "Já existe um plano com este nome.", "PLAN_NAME_IN_USE");
    }
    throw error;
  }
}
