import { ApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";

async function getPlanForCompany(companyId: string) {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: {
      plan: {
        select: { name: true, maxUsers: true, maxProducts: true },
      },
    },
  });
  return company?.plan ?? null;
}

export async function assertCanAddProduct(companyId: string): Promise<void> {
  const plan = await getPlanForCompany(companyId);
  const maxProducts = plan?.maxProducts ?? null;
  if (maxProducts === null) return;

  const count = await prisma.product.count({ where: { companyId } });
  if (count >= maxProducts) {
    throw new ApiError(
      409,
      `Limite de ${maxProducts} produtos do plano ${plan?.name ?? "atual"} atingido. Faça upgrade do plano para cadastrar mais produtos.`,
      "PLAN_LIMIT_REACHED",
    );
  }
}

export async function assertCanAddUser(companyId: string): Promise<void> {
  const plan = await getPlanForCompany(companyId);
  const maxUsers = plan?.maxUsers ?? null;
  if (maxUsers === null) return;

  const count = await prisma.user.count({ where: { companyId } });
  if (count >= maxUsers) {
    throw new ApiError(
      409,
      `Limite de ${maxUsers} usuários do plano ${plan?.name ?? "atual"} atingido. Faça upgrade do plano para cadastrar mais usuários.`,
      "PLAN_LIMIT_REACHED",
    );
  }
}

export async function assertCanActivateUser(companyId: string): Promise<void> {
  const plan = await getPlanForCompany(companyId);
  const maxUsers = plan?.maxUsers ?? null;
  if (maxUsers === null) return;

  const activeCount = await prisma.user.count({
    where: { companyId, active: true, role: { not: "SUPER_ADMIN" } },
  });
  if (activeCount >= maxUsers) {
    throw new ApiError(
      409,
      `Limite de ${maxUsers} usuários ativos do plano ${plan?.name ?? "atual"} atingido. Desative outro usuário ou faça upgrade do plano.`,
      "PLAN_LIMIT_REACHED",
    );
  }
}

export async function getCompanyPlanName(companyId: string): Promise<string | null> {
  const plan = await getPlanForCompany(companyId);
  return plan?.name ?? null;
}
