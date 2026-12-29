import {
  addDays,
  addMonths,
  formatDateKey,
  formatMonthKey,
  startOfDay,
  startOfMonth,
} from "@/lib/dates";
import {
  formatDateKeyLabel,
  formatMonthKeyLabel,
} from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { roundMoney } from "@/lib/utils";
import { getRecentAuditLogs } from "@/services/server/audit";
import type { AdminDashboardDTO } from "@/types/admin";

export async function getAdminDashboard(): Promise<AdminDashboardDTO> {
  const now = new Date();
  const startDay = startOfDay(addDays(now, -13));
  const startMonth = startOfMonth(addMonths(startOfMonth(now), -11));

  const [
    companies,
    activeCompanies,
    blockedCompanies,
    users,
    products,
    orders,
    ordersWithItems,
    revenueAggregate,
    plans,
    companiesForGrowth,
    recentOrders,
    recentUsers,
    allCompanies,
    allOrdersForTop,
    allUsersForTop,
    recentActivity,
  ] = await Promise.all([
    prisma.company.count(),
    prisma.company.count({ where: { status: "ACTIVE" } }),
    prisma.company.count({ where: { status: "BLOCKED" } }),
    prisma.user.count({ where: { role: { not: "SUPER_ADMIN" } } }),
    prisma.product.count(),
    prisma.order.count(),
    prisma.order.count({ where: { items: { some: {} } } }),
    prisma.order.aggregate({
      where: { status: "CLOSED" },
      _sum: { total: true },
    }),
    prisma.plan.count(),
    prisma.company.findMany({
      where: { createdAt: { gte: startMonth } },
      select: { createdAt: true },
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: startDay } },
      select: { createdAt: true, status: true, total: true },
    }),
    prisma.user.findMany({
      where: { createdAt: { gte: startDay } },
      select: { createdAt: true },
    }),
    prisma.company.findMany({
      select: { id: true, name: true },
    }),
    prisma.order.findMany({
      select: { companyId: true, status: true, total: true },
    }),
    prisma.user.findMany({
      where: { role: { not: "SUPER_ADMIN" }, companyId: { not: null } },
      select: { companyId: true },
    }),
    getRecentAuditLogs(8),
  ]);

  const companyGrowthMap = new Map<string, number>();
  for (let index = 0; index < 12; index += 1) {
    const month = startOfMonth(addMonths(startMonth, index));
    companyGrowthMap.set(formatMonthKey(month), 0);
  }
  for (const company of companiesForGrowth) {
    const key = formatMonthKey(company.createdAt);
    const current = companyGrowthMap.get(key);
    if (current !== undefined) companyGrowthMap.set(key, current + 1);
  }

  const ordersDayMap = new Map<string, { orders: number; revenue: number }>();
  const dates: string[] = [];
  for (let index = 0; index < 14; index += 1) {
    const day = addDays(startDay, index);
    const key = formatDateKey(day);
    dates.push(key);
    ordersDayMap.set(key, { orders: 0, revenue: 0 });
  }
  for (const order of recentOrders) {
    const key = formatDateKey(order.createdAt);
    const entry = ordersDayMap.get(key);
    if (!entry) continue;
    entry.orders += 1;
    if (order.status === "CLOSED") {
      entry.revenue = roundMoney(entry.revenue + Number(order.total));
    }
  }

  const companiesDayMap = new Map<string, number>();
  const usersDayMap = new Map<string, number>();
  for (const key of dates) {
    companiesDayMap.set(key, 0);
    usersDayMap.set(key, 0);
  }
  for (const company of companiesForGrowth) {
    const key = formatDateKey(company.createdAt);
    const current = companiesDayMap.get(key);
    if (current !== undefined) companiesDayMap.set(key, current + 1);
  }
  for (const user of recentUsers) {
    const key = formatDateKey(user.createdAt);
    const current = usersDayMap.get(key);
    if (current !== undefined) usersDayMap.set(key, current + 1);
  }

  const companyNames = new Map(allCompanies.map((company) => [company.id, company.name]));
  const usage = new Map<
    string,
    { orders: number; revenue: number; users: number }
  >();
  for (const company of allCompanies) {
    usage.set(company.id, { orders: 0, revenue: 0, users: 0 });
  }
  for (const order of allOrdersForTop) {
    const entry = usage.get(order.companyId);
    if (!entry) continue;
    entry.orders += 1;
    if (order.status === "CLOSED") {
      entry.revenue = roundMoney(entry.revenue + Number(order.total));
    }
  }
  for (const user of allUsersForTop) {
    if (!user.companyId) continue;
    const entry = usage.get(user.companyId);
    if (entry) entry.users += 1;
  }

  const topCompanies = Array.from(usage.entries())
    .map(([companyId, data]) => ({
      companyId,
      name: companyNames.get(companyId) ?? "Empresa",
      orders: data.orders,
      revenue: data.revenue,
      users: data.users,
    }))
    .filter((item) => item.orders > 0)
    .sort((a, b) => b.orders - a.orders || b.revenue - a.revenue)
    .slice(0, 6);

  return {
    totals: {
      companies,
      activeCompanies,
      blockedCompanies,
      users,
      products,
      orders,
      ordersWithItems,
      revenue: roundMoney(Number(revenueAggregate._sum.total ?? 0)),
      plans,
    },
    charts: {
      companyGrowth: Array.from(companyGrowthMap.entries()).map(
        ([month, count]) => ({
          month,
          label: formatMonthKeyLabel(month),
          companies: count,
        }),
      ),
      ordersByDay: dates.map((date) => {
        const entry = ordersDayMap.get(date) ?? { orders: 0, revenue: 0 };
        return {
          date,
          label: formatDateKeyLabel(date),
          orders: entry.orders,
          revenue: entry.revenue,
        };
      }),
      topCompanies,
      activity: dates.map((date) => ({
        date,
        label: formatDateKeyLabel(date),
        orders: ordersDayMap.get(date)?.orders ?? 0,
        companies: companiesDayMap.get(date) ?? 0,
        users: usersDayMap.get(date) ?? 0,
      })),
    },
    recentActivity,
    generatedAt: now.toISOString(),
  };
}
