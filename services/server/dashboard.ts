import { endOfDay, startOfDay } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { roundMoney } from "@/lib/utils";
import type { DashboardDTO } from "@/types/dashboard";

export async function getDashboard(companyId: string): Promise<DashboardDTO> {
  const now = new Date();
  const start = startOfDay(now);
  const end = endOfDay(now);

  const [openOrders, preparing, completed, closedToday, revenueAggregate] =
    await prisma.$transaction([
      prisma.order.count({
        where: { companyId, status: { not: "CLOSED" } },
      }),
      prisma.order.count({ where: { companyId, status: "PREPARING" } }),
      prisma.order.count({
        where: { companyId, status: { in: ["READY", "DELIVERED"] } },
      }),
      prisma.order.count({
        where: {
          companyId,
          status: "CLOSED",
          closedAt: { gte: start, lte: end },
        },
      }),
      prisma.order.aggregate({
        where: {
          companyId,
          status: "CLOSED",
          closedAt: { gte: start, lte: end },
        },
        _sum: { total: true },
      }),
    ]);

  const revenueToday = roundMoney(Number(revenueAggregate._sum.total ?? 0));

  return {
    openOrders,
    preparing,
    completed,
    closedToday,
    revenueToday,
    averageTicketToday:
      closedToday > 0 ? roundMoney(revenueToday / closedToday) : 0,
    generatedAt: now.toISOString(),
  };
}
