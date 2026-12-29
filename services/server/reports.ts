import { REPORT_MAX_RANGE_DAYS } from "@/lib/constants";
import {
  addMonths,
  diffInCalendarDays,
  eachDay,
  endOfDay,
  formatDateKey,
  formatMonthKey,
  parseDateOnly,
  startOfDay,
  startOfMonth,
} from "@/lib/dates";
import { ApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { buildProductThumbnailUrl } from "@/lib/product-images";
import { roundMoney } from "@/lib/utils";
import {
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/types/order";
import type {
  DailyRevenuePoint,
  MonthlyRevenuePoint,
  PaymentMethodReport,
  ReportDTO,
  TopProductReport,
} from "@/types/reports";

export interface ResolvedReportRange {
  from: Date;
  to: Date;
}

export function resolveReportRange(
  fromParam?: string,
  toParam?: string,
): ResolvedReportRange {
  const today = startOfDay(new Date());

  const from = fromParam !== undefined ? parseDateOnly(fromParam) : startOfMonth(today);
  const to = toParam !== undefined ? parseDateOnly(toParam) : today;

  if (!from || !to) {
    throw new ApiError(422, "Período inválido. Informe datas no formato AAAA-MM-DD.", "INVALID_RANGE");
  }
  if (from.getTime() > to.getTime()) {
    throw new ApiError(422, "A data inicial não pode ser posterior à data final.", "INVALID_RANGE");
  }

  const days = diffInCalendarDays(from, to) + 1;
  if (days > REPORT_MAX_RANGE_DAYS) {
    throw new ApiError(
      422,
      `O período máximo do relatório é de ${REPORT_MAX_RANGE_DAYS} dias.`,
      "RANGE_TOO_LONG",
    );
  }

  return { from: startOfDay(from), to: startOfDay(to) };
}

export async function getReport(
  companyId: string,
  range: ResolvedReportRange,
): Promise<ReportDTO> {
  const now = new Date();
  const rangeStart = startOfDay(range.from);
  const rangeEnd = endOfDay(range.to);
  const monthlyStart = startOfMonth(addMonths(startOfMonth(now), -11));
  const monthlyEnd = endOfDay(now);

  const [ordersInRange, monthlyOrders] = await Promise.all([
    prisma.order.findMany({
      where: {
        companyId,
        status: "CLOSED",
        closedAt: { gte: rangeStart, lte: rangeEnd },
      },
      select: {
        total: true,
        closedAt: true,
        paymentMethod: true,
        items: {
          select: {
            productId: true,
            productName: true,
            quantity: true,
            unitPrice: true,
          },
        },
      },
      orderBy: { closedAt: "asc" },
    }),
    prisma.order.findMany({
      where: {
        companyId,
        status: "CLOSED",
        closedAt: { gte: monthlyStart, lte: monthlyEnd },
      },
      select: { total: true, closedAt: true },
    }),
  ]);

  const dailyMap = new Map<string, DailyRevenuePoint>();
  for (const day of eachDay(rangeStart, rangeEnd)) {
    const key = formatDateKey(day);
    dailyMap.set(key, { date: key, revenue: 0, orders: 0 });
  }

  const monthlyMap = new Map<string, MonthlyRevenuePoint>();
  for (let index = 0; index < 12; index += 1) {
    const month = startOfMonth(addMonths(monthlyStart, index));
    const key = formatMonthKey(month);
    monthlyMap.set(key, { month: key, revenue: 0, orders: 0 });
  }

  const paymentMap = new Map<PaymentMethod, PaymentMethodReport>();
  for (const method of PAYMENT_METHODS) {
    paymentMap.set(method, { method, total: 0, count: 0 });
  }

  const productMap = new Map<string, TopProductReport>();

  let revenue = 0;
  let itemsSold = 0;

  for (const order of ordersInRange) {
    const orderTotal = roundMoney(Number(order.total));
    revenue = roundMoney(revenue + orderTotal);

    if (order.closedAt) {
      const dayKey = formatDateKey(order.closedAt);
      const point = dailyMap.get(dayKey);
      if (point) {
        point.revenue = roundMoney(point.revenue + orderTotal);
        point.orders += 1;
      }

      if (order.paymentMethod) {
        const payment = paymentMap.get(order.paymentMethod as PaymentMethod);
        if (payment) {
          payment.total = roundMoney(payment.total + orderTotal);
          payment.count += 1;
        }
      }
    }

    for (const item of order.items) {
      const lineTotal = roundMoney(Number(item.unitPrice) * item.quantity);
      itemsSold += item.quantity;

      const current: TopProductReport = productMap.get(item.productId) ?? {
        productId: item.productId,
        name: item.productName,
        imageUrl: null,
        thumbnailUrl: null,
        quantity: 0,
        revenue: 0,
      };
      current.name = item.productName;
      current.quantity += item.quantity;
      current.revenue = roundMoney(current.revenue + lineTotal);
      productMap.set(item.productId, current);
    }
  }

  for (const order of monthlyOrders) {
    if (!order.closedAt) continue;
    const key = formatMonthKey(order.closedAt);
    const point = monthlyMap.get(key);
    if (!point) continue;
    point.revenue = roundMoney(point.revenue + Number(order.total));
    point.orders += 1;
  }

  const closedOrders = ordersInRange.length;
  const productIds = Array.from(productMap.keys());
  const productImages =
    productIds.length > 0
      ? await prisma.product.findMany({
          where: { companyId, id: { in: productIds } },
          select: { id: true, imageUrl: true },
        })
      : [];
  const imageByProductId = new Map(
    productImages.map((product) => [product.id, product.imageUrl]),
  );

  return {
    from: formatDateKey(rangeStart),
    to: formatDateKey(range.to),
    summary: {
      revenue,
      closedOrders,
      averageTicket:
        closedOrders > 0 ? roundMoney(revenue / closedOrders) : 0,
      itemsSold,
    },
    topProducts: Array.from(productMap.values())
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 10)
      .map((product) => {
        const imageUrl = imageByProductId.get(product.productId) ?? null;
        return {
          ...product,
          imageUrl,
          thumbnailUrl: buildProductThumbnailUrl(imageUrl),
        };
      }),
    dailyRevenue: Array.from(dailyMap.values()),
    monthlyRevenue: Array.from(monthlyMap.values()),
    paymentMethods: Array.from(paymentMap.values()),
  };
}
