import { Prisma, type CompanyStatus, type SubscriptionStatus } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/lib/admin";
import { getCompanyBlockReason } from "@/lib/company";
import { addDays, endOfDay, parseDateOnly, startOfDay } from "@/lib/dates";
import { ApiError } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import {
  deleteBrandingImageFiles,
  removeStoredBrandingImage,
  saveBrandingImage,
  type StoredBrandingImage,
} from "@/services/server/branding-images";
import { logAudit, getRecentAuditLogs, type AuditActor } from "@/services/server/audit";
import { generateUniqueSlug } from "@/services/server/menu";
import { disconnectCompany } from "@/lib/socket-server";
import type {
  AdminCompanyDTO,
  AdminCompanyDetailDTO,
  AuditLogDTO,
  CompanyOptionDTO,
  PaginationDTO,
} from "@/types/admin";

export const companyInclude = Prisma.validator<Prisma.CompanyInclude>()({
  plan: { select: { id: true, name: true } },
  _count: { select: { users: true, products: true, orders: true } },
});

type CompanyWithRelations = Prisma.CompanyGetPayload<{
  include: typeof companyInclude;
}>;

function iso(date: Date | null): string | null {
  return date ? date.toISOString() : null;
}

export function toCompanyDTO(company: CompanyWithRelations): AdminCompanyDTO {
  return {
    id: company.id,
    name: company.name,
    logoUrl: company.logoUrl,
    responsibleName: company.responsibleName,
    email: company.email,
    phone: company.phone,
    plan: company.plan,
    status: company.status as AdminCompanyDTO["status"],
    subscriptionStatus:
      company.subscriptionStatus as AdminCompanyDTO["subscriptionStatus"],
    subscriptionStartDate: iso(company.subscriptionStartDate),
    subscriptionEndDate: iso(company.subscriptionEndDate),
    lastAccessAt: iso(company.lastAccessAt),
    createdAt: company.createdAt.toISOString(),
    updatedAt: company.updatedAt.toISOString(),
    counts: {
      users: company._count.users,
      products: company._count.products,
      orders: company._count.orders,
    },
  };
}

function parseOptionalDate(
  value: string | null | undefined,
  endOfDayBoundary: boolean,
): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const parsed = parseDateOnly(value);
  if (!parsed) {
    throw new ApiError(422, "Data inválida. Use o formato AAAA-MM-DD.", "INVALID_DATE");
  }
  return endOfDayBoundary ? endOfDay(parsed) : startOfDay(parsed);
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export interface ListCompaniesParams {
  page: number;
  pageSize: number;
  search?: string;
  status?: "ALL" | "ACTIVE" | "BLOCKED";
  planId?: string;
}

export async function listCompanies(
  params: ListCompaniesParams,
): Promise<{ items: AdminCompanyDTO[]; pagination: PaginationDTO }> {
  const where: Prisma.CompanyWhereInput = {};

  if (params.status && params.status !== "ALL") {
    where.status = params.status as CompanyStatus;
  }
  if (params.planId) where.planId = params.planId;
  if (params.search) {
    const search = params.search;
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { responsibleName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
    ];
  }

  const [total, companies] = await prisma.$transaction([
    prisma.company.count({ where }),
    prisma.company.findMany({
      where,
      include: companyInclude,
      orderBy: { createdAt: "desc" },
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
  ]);

  return {
    items: companies.map(toCompanyDTO),
    pagination: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    },
  };
}

export async function listCompanyOptions(): Promise<CompanyOptionDTO[]> {
  const companies = await prisma.company.findMany({
    select: { id: true, name: true, status: true },
    orderBy: { name: "asc" },
  });
  return companies.map((company) => ({
    id: company.id,
    name: company.name,
    status: company.status as CompanyOptionDTO["status"],
  }));
}

export interface CreateCompanyInput {
  name: string;
  responsibleName: string;
  email: string;
  phone?: string | null;
  planId: string;
  status?: "ACTIVE" | "BLOCKED";
  subscriptionStatus?: "ACTIVE" | "TRIAL" | "SUSPENDED" | "EXPIRED" | "CANCELED";
  subscriptionStartDate?: string | null;
  subscriptionEndDate?: string | null;
  adminUsername: string;
  adminEmail: string;
  adminPassword: string;
}

export interface UpdateCompanyInput {
  name?: string;
  responsibleName?: string;
  email?: string;
  phone?: string | null;
  planId?: string;
  status?: "ACTIVE" | "BLOCKED";
  subscriptionStatus?: "ACTIVE" | "TRIAL" | "SUSPENDED" | "EXPIRED" | "CANCELED";
  subscriptionStartDate?: string | null;
  subscriptionEndDate?: string | null;
  removeLogo?: boolean;
}

interface CompanyMutationOptions {
  logoFile?: File | null;
  actor: AuditActor;
}

export async function createCompany(
  input: CreateCompanyInput,
  options: CompanyMutationOptions,
): Promise<AdminCompanyDTO> {
  const plan = await prisma.plan.findUnique({
    where: { id: input.planId },
    select: { id: true, name: true, active: true, maxUsers: true },
  });
  if (!plan) {
    throw new ApiError(422, "Plano não encontrado.", "PLAN_NOT_FOUND");
  }
  if (!plan.active) {
    throw new ApiError(422, "Escolha um plano ativo para a nova empresa.", "PLAN_INACTIVE");
  }
  if (plan.maxUsers !== null && plan.maxUsers < 1) {
    throw new ApiError(422, "O plano selecionado não permite usuários.", "PLAN_LIMIT_REACHED");
  }

  const usernameConflict = await prisma.user.findUnique({
    where: { username: input.adminUsername },
    select: { id: true },
  });
  if (usernameConflict) {
    throw new ApiError(409, "Este nome de usuário já está em uso.", "USERNAME_IN_USE");
  }
  const emailConflict = await prisma.user.findUnique({
    where: { email: input.adminEmail },
    select: { id: true },
  });
  if (emailConflict) {
    throw new ApiError(409, "Este email de acesso já está em uso.", "EMAIL_IN_USE");
  }

  const startDate =
    parseOptionalDate(input.subscriptionStartDate, false) ?? new Date();
  const endDate =
    parseOptionalDate(input.subscriptionEndDate, true) ??
    endOfDay(addDays(startDate, 30));
  if (endDate.getTime() < startDate.getTime()) {
    throw new ApiError(
      422,
      "A data de vencimento deve ser posterior à data de início.",
      "INVALID_SUBSCRIPTION_DATES",
    );
  }

  let storedLogo: StoredBrandingImage | null = null;
  if (options.logoFile) {
    storedLogo = await saveBrandingImage(options.logoFile, "companies");
  }

  const passwordHash = await hashPassword(input.adminPassword);
  const menuSlug = await generateUniqueSlug(input.name);

  try {
    const company = await prisma.$transaction(async (tx) => {
      const created = await tx.company.create({
        data: {
          name: input.name,
          responsibleName: input.responsibleName,
          email: input.email,
          phone: input.phone ?? null,
          planId: plan.id,
          status: (input.status ?? "ACTIVE") as CompanyStatus,
          subscriptionStatus: (input.subscriptionStatus ?? "TRIAL") as SubscriptionStatus,
          subscriptionStartDate: startDate,
          subscriptionEndDate: endDate,
          logoUrl: storedLogo?.imageUrl ?? null,
        },
        include: companyInclude,
      });

      await tx.user.create({
        data: {
          name: input.responsibleName,
          username: input.adminUsername,
          email: input.adminEmail,
          passwordHash,
          role: "ADMIN",
          active: true,
          companyId: created.id,
        },
      });

      await tx.menuConfig.create({
        data: {
          companyId: created.id,
          slug: menuSlug,
          description: null,
          primaryColor: "#f97316",
          secondaryColor: "#f59e0b",
          active: true,
        },
      });

      await tx.marketingConfig.create({
        data: { companyId: created.id, requireConsent: true },
      });

      return tx.company.findUniqueOrThrow({
        where: { id: created.id },
        include: companyInclude,
      });
    });

    await logAudit({
      actor: options.actor,
      companyId: company.id,
      action: AUDIT_ACTIONS.COMPANY_CREATED,
      entityType: "company",
      entityId: company.id,
      description: `Empresa "${company.name}" criada no plano ${plan.name}.`,
      metadata: {
        plan: plan.name,
        adminUsername: input.adminUsername,
        adminEmail: input.adminEmail,
      } satisfies Prisma.InputJsonObject,
    });

    return toCompanyDTO(company);
  } catch (error) {
    await removeStoredBrandingImage(storedLogo);
    if (isUniqueConstraintError(error)) {
      throw new ApiError(
        409,
        "Nome de usuário ou email de acesso já está em uso.",
        "USERNAME_IN_USE",
      );
    }
    throw error;
  }
}

export async function updateCompany(
  companyId: string,
  input: UpdateCompanyInput,
  options: CompanyMutationOptions,
): Promise<AdminCompanyDTO> {
  const existing = await prisma.company.findUnique({
    where: { id: companyId },
    select: {
      id: true,
      name: true,
      status: true,
      planId: true,
      subscriptionStatus: true,
      subscriptionStartDate: true,
      subscriptionEndDate: true,
      logoUrl: true,
    },
  });
  if (!existing) {
    throw new ApiError(404, "Empresa não encontrada.", "COMPANY_NOT_FOUND");
  }

  if (input.planId !== undefined && input.planId !== existing.planId) {
    const plan = await prisma.plan.findUnique({
      where: { id: input.planId },
      select: { id: true, name: true, active: true },
    });
    if (!plan) {
      throw new ApiError(422, "Plano não encontrado.", "PLAN_NOT_FOUND");
    }
    if (!plan.active) {
      throw new ApiError(422, "Escolha um plano ativo para a empresa.", "PLAN_INACTIVE");
    }
  }

  const nextStart =
    input.subscriptionStartDate !== undefined
      ? parseOptionalDate(input.subscriptionStartDate, false)
      : existing.subscriptionStartDate;
  const nextEnd =
    input.subscriptionEndDate !== undefined
      ? parseOptionalDate(input.subscriptionEndDate, true)
      : existing.subscriptionEndDate;

  if (input.subscriptionStartDate !== undefined || input.subscriptionEndDate !== undefined) {
    if (nextStart && nextEnd && nextEnd.getTime() < nextStart.getTime()) {
      throw new ApiError(
        422,
        "A data de vencimento deve ser posterior à data de início.",
        "INVALID_SUBSCRIPTION_DATES",
      );
    }
  }

  let storedLogo: StoredBrandingImage | null = null;
  if (options.logoFile) {
    storedLogo = await saveBrandingImage(options.logoFile, "companies");
  }

  let nextLogoUrl = existing.logoUrl;
  if (storedLogo) {
    nextLogoUrl = storedLogo.imageUrl;
  } else if (input.removeLogo) {
    nextLogoUrl = null;
  }

  const data: Prisma.CompanyUncheckedUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.responsibleName !== undefined) data.responsibleName = input.responsibleName;
  if (input.email !== undefined) data.email = input.email;
  if (input.phone !== undefined) data.phone = input.phone;
  if (input.planId !== undefined) data.planId = input.planId;
  if (input.status !== undefined) data.status = input.status as CompanyStatus;
  if (input.subscriptionStatus !== undefined) {
    data.subscriptionStatus = input.subscriptionStatus as SubscriptionStatus;
  }
  if (input.subscriptionStartDate !== undefined) {
    data.subscriptionStartDate = nextStart ?? null;
  }
  if (input.subscriptionEndDate !== undefined) {
    data.subscriptionEndDate = nextEnd ?? null;
  }
  data.logoUrl = nextLogoUrl;

  let company: CompanyWithRelations;
  try {
    company = await prisma.company.update({
      where: { id: companyId },
      data,
      include: companyInclude,
    });
  } catch (error) {
    await removeStoredBrandingImage(storedLogo);
    throw error;
  }

  if (existing.logoUrl && existing.logoUrl !== company.logoUrl) {
    await deleteBrandingImageFiles(existing.logoUrl);
  }

  const onlyStatusChanged =
    input.status !== undefined &&
    input.status !== existing.status &&
    Object.entries(input).every(
      ([key, value]) =>
        value === undefined || key === "status" || key === "removeLogo",
    );

  const statusChanged = input.status !== undefined && input.status !== existing.status;
  const blockReason = getCompanyBlockReason(company);

  await logAudit({
    actor: options.actor,
    companyId: company.id,
    action: onlyStatusChanged
      ? AUDIT_ACTIONS.COMPANY_STATUS_CHANGED
      : AUDIT_ACTIONS.COMPANY_UPDATED,
    entityType: "company",
    entityId: company.id,
    description: onlyStatusChanged
      ? `Empresa "${company.name}" ${statusChanged && input.status === "BLOCKED" ? "bloqueada" : "reativada"}.`
      : `Dados da empresa "${company.name}" atualizados.`,
    metadata: {
      status: company.status,
      subscriptionStatus: company.subscriptionStatus,
      planId: company.planId,
    } satisfies Prisma.InputJsonObject,
  });

  if (blockReason) {
    disconnectCompany(company.id);
  }

  return toCompanyDTO(company);
}

export async function getCompanyDetail(
  companyId: string,
): Promise<AdminCompanyDetailDTO> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    include: companyInclude,
  });
  if (!company) {
    throw new ApiError(404, "Empresa não encontrada.", "COMPANY_NOT_FOUND");
  }

  const [revenueAggregate, users, recentOrders, recentLogs] = await Promise.all([
    prisma.order.aggregate({
      where: { companyId, status: "CLOSED" },
      _sum: { total: true },
    }),
    prisma.user.findMany({
      where: { companyId, role: { not: "SUPER_ADMIN" } },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        role: true,
        active: true,
        lastAccessAt: true,
        createdAt: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.order.findMany({
      where: { companyId },
      select: {
        id: true,
        number: true,
        customerName: true,
        tableNumber: true,
        status: true,
        total: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    getRecentAuditLogs(10, companyId),
  ]);

  const base = toCompanyDTO(company);

  return {
    ...base,
    revenueClosed: Number(revenueAggregate._sum.total ?? 0),
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role as AdminCompanyDetailDTO["users"][number]["role"],
      active: user.active,
      lastAccessAt: iso(user.lastAccessAt),
      createdAt: user.createdAt.toISOString(),
    })),
    recentOrders: recentOrders.map((order) => ({
      id: order.id,
      number: order.number,
      customerName: order.customerName,
      tableNumber: order.tableNumber,
      status: order.status as AdminCompanyDetailDTO["recentOrders"][number]["status"],
      total: Number(order.total),
      createdAt: order.createdAt.toISOString(),
    })),
    recentLogs: recentLogs as AuditLogDTO[],
  };
}

export async function getCompanyForImpersonation(companyId: string) {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { id: true, name: true, status: true },
  });
  if (!company) {
    throw new ApiError(404, "Empresa não encontrada.", "COMPANY_NOT_FOUND");
  }
  return company;
}
