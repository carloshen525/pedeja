import { Prisma, type CampaignEvent, type CampaignRecipient } from "@prisma/client";
import { ContactService } from "@/services/server/contacts";
import { prisma } from "@/lib/prisma";
import {
  addDaysToDateKey,
  dateKeyFromDbDate,
  endOfDateKeyInZone,
  formatDateKeyInZone,
  formatTimeInZone,
  getMarketingTimezone,
  getZonedParts,
  parseDateKeyParts,
  startOfDateKeyInZone,
  weekdayOfDateKey,
} from "@/lib/marketing-utils";
import type {
  CampaignComparisonDTO,
  CampaignComparisonItemDTO,
  CampaignEventDTO,
  CampaignMetricsDTO,
  CampaignReportDTO,
  CampaignStatusValue,
  HistoryListResponse,
  HistoryRowDTO,
  InsightsDTO,
  MarketingOverviewDTO,
  PaginationDTO,
  ReportSeriesPointDTO,
  BestTimeInsightDTO,
  BestWeekdayInsightDTO,
  TopCampaignInsightDTO,
  TopMessageInsightDTO,
  TopProductInsightDTO,
  PotentialCustomerInsightDTO,
} from "@/types/marketing-intelligent";

export interface MetricsRange {
  from?: Date | null;
  to?: Date | null;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function money(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return round2(Number(value));
}

function inRange(date: Date | null | undefined, range?: MetricsRange): boolean {
  if (!range) return true;
  if (!date) return !range.from && !range.to;
  if (range.from && date < range.from) return false;
  if (range.to && date > range.to) return false;
  return true;
}

export function toCampaignEventDTO(
  event: CampaignEvent & {
    campaign?: { name: string } | null;
    contact?: { name: string | null } | null;
  },
): CampaignEventDTO {
  return {
    id: event.id,
    campaignId: event.campaignId,
    campaignName: event.campaign?.name,
    type: event.type,
    source: event.source,
    device: event.device,
    referrer: event.referrer,
    url: event.url,
    value: event.value === null ? null : money(event.value),
    orderId: event.orderId,
    metadata:
      event.metadata &&
      typeof event.metadata === "object" &&
      !Array.isArray(event.metadata)
        ? (event.metadata as Record<string, unknown>)
        : null,
    contactId: event.contactId,
    contactName: event.contact?.name ?? null,
    occurredAt: event.occurredAt.toISOString(),
  };
}

function recipientTimestamp(recipient: CampaignRecipient): Date {
  return recipient.sentAt ?? recipient.scheduledAt ?? recipient.createdAt;
}

export async function computeCampaignMetrics(
  companyId: string,
  campaignId: string,
  range?: MetricsRange,
): Promise<CampaignMetricsDTO> {
  const [recipientsAll, eventsAll, ordersAll] = await Promise.all([
    prisma.campaignRecipient.findMany({
      where: { companyId, campaignId },
    }),
    prisma.campaignEvent.findMany({
      where: { companyId, campaignId },
    }),
    prisma.order.findMany({
      where: { companyId, campaignId, status: "CLOSED" },
      select: { id: true, total: true, closedAt: true },
    }),
  ]);

  const recipients = recipientsAll.filter((recipient) =>
    inRange(recipientTimestamp(recipient), range),
  );
  const events = eventsAll.filter((event) => inRange(event.occurredAt, range));
  const orders = ordersAll.filter((order) => inRange(order.closedAt, range));

  const sentStatuses = new Set(["SENT", "DELIVERED", "READ"]);
  const sentRecipients = recipients.filter(
    (recipient) => sentStatuses.has(recipient.status) || Boolean(recipient.sentAt),
  );
  const deliveredRecipients = recipients.filter(
    (recipient) =>
      Boolean(recipient.deliveredAt) ||
      recipient.status === "DELIVERED" ||
      recipient.status === "READ",
  );
  const readRecipients = recipients.filter(
    (recipient) => Boolean(recipient.readAt) || recipient.status === "READ",
  );
  const repliedRecipients = recipients.filter((recipient) =>
    range ? inRange(recipient.repliedAt, range) : Boolean(recipient.repliedAt),
  );

  const countByType = new Map<string, CampaignEvent[]>();
  for (const event of events) {
    const list = countByType.get(event.type) ?? [];
    list.push(event);
    countByType.set(event.type, list);
  }
  const eventsOf = (type: string): CampaignEvent[] => countByType.get(type) ?? [];

  const clicks = eventsOf("LINK_CLICK");
  const uniqueKey = (event: CampaignEvent): string =>
    event.recipientId ?? event.contactId ?? `anonymous:${event.id}`;
  const uniqueClicks = new Set(clicks.map(uniqueKey)).size;
  const menuOpens = eventsOf("MENU_OPEN");
  const uniqueMenuViews = new Set(menuOpens.map(uniqueKey)).size;
  const productViews = eventsOf("PRODUCT_VIEW").length;
  const engagementSeconds = round2(
    eventsOf("MENU_ENGAGEMENT").reduce((sum, event) => {
      const metadata = event.metadata as Record<string, unknown> | null;
      const duration = Number(metadata?.durationSeconds ?? 0);
      return sum + (Number.isFinite(duration) ? duration : 0);
    }, 0),
  );

  const replies = eventsOf("REPLY_RECEIVED").length;
  const repliedContacts = new Set(
    repliedRecipients.map((recipient) => recipient.contactId),
  );
  const replyTimes = repliedRecipients
    .map((recipient) => recipient.replyTimeSeconds)
    .filter((value): value is number => typeof value === "number");
  const avgReplySeconds =
    replyTimes.length > 0
      ? Math.round(replyTimes.reduce((sum, value) => sum + value, 0) / replyTimes.length)
      : null;

  const orderEvents = eventsOf("ORDER_PLACED");
  const reactivatedCustomers = new Set(
    orderEvents
      .filter((event) => {
        const metadata = event.metadata as Record<string, unknown> | null;
        return metadata?.reactivated === true;
      })
      .map((event) => event.contactId ?? event.orderId ?? event.id),
  ).size;

  const sent = sentRecipients.length;
  const delivered = deliveredRecipients.length;
  const revenue = round2(orders.reduce((sum, order) => sum + Number(order.total), 0));
  const ordersCount = orders.length;
  const averageTicket = ordersCount > 0 ? round2(revenue / ordersCount) : 0;
  const conversionRate = sent > 0 ? round1((ordersCount / sent) * 100) : 0;

  return {
    totalRecipients: recipients.length,
    pending: recipients.filter((recipient) => recipient.status === "PENDING").length,
    scheduled: recipients.filter((recipient) => recipient.status === "SCHEDULED").length,
    sent,
    delivered,
    read: readRecipients.length,
    failed: recipients.filter((recipient) => recipient.status === "FAILED").length,
    skipped: recipients.filter((recipient) => recipient.status === "SKIPPED").length,
    clicks: clicks.length,
    uniqueClicks,
    menuViews: menuOpens.length,
    uniqueMenuViews,
    productViews,
    conversationsStarted: repliedContacts.size,
    replies,
    avgReplySeconds,
    orders: ordersCount,
    reactivatedCustomers,
    revenue,
    averageTicket,
    conversionRate,
    deliveryRate: sent > 0 ? round1((delivered / sent) * 100) : 0,
    clickRate: sent > 0 ? round1((uniqueClicks / sent) * 100) : 0,
    replyRate: sent > 0 ? round1((repliedContacts.size / sent) * 100) : 0,
    revenuePerMessage: sent > 0 ? round2(revenue / sent) : 0,
    engagementSeconds,
  };
}

export async function getCampaignMetrics(
  companyId: string,
  campaignId: string,
  range?: MetricsRange,
): Promise<CampaignMetricsDTO> {
  const campaign = await prisma.marketingCampaign.findFirst({
    where: { id: campaignId, companyId },
    select: { id: true },
  });
  if (!campaign) {
    throw new Error("CAMPANHA_NAO_ENCONTRADA");
  }
  return computeCampaignMetrics(companyId, campaignId, range);
}

export function buildFunnel(metrics: CampaignMetricsDTO): Array<{
  key: string;
  label: string;
  value: number;
}> {
  return [
    { key: "sent", label: "Mensagens enviadas", value: metrics.sent },
    { key: "delivered", label: "Mensagens entregues", value: metrics.delivered },
    { key: "clicked", label: "Cliques no link", value: metrics.uniqueClicks },
    { key: "menu", label: "Cardápio aberto", value: metrics.uniqueMenuViews },
    { key: "replied", label: "Conversas iniciadas", value: metrics.conversationsStarted },
    { key: "ordered", label: "Pedidos realizados", value: metrics.orders },
  ];
}

function resolveRangeDates(range?: { from?: string | null; to?: string | null }): {
  fromKey: string;
  toKey: string;
  from: Date;
  to: Date;
} {
  const timezone = getMarketingTimezone();
  const now = new Date();
  const todayKey = formatDateKeyInZone(now, timezone);
  const toKey = range?.to && parseDateKeyParts(range.to) ? range.to : todayKey;
  const fromKey =
    range?.from && parseDateKeyParts(range.from)
      ? range.from
      : addDaysToDateKey(toKey, -29);
  const from = startOfDateKeyInZone(fromKey, timezone) ?? new Date(now.getTime() - 29 * 86400000);
  const to = endOfDateKeyInZone(toKey, timezone) ?? now;
  return { fromKey, toKey, from: from <= to ? from : to, to };
}

export async function getCampaignReport(
  companyId: string,
  range?: { from?: string | null; to?: string | null },
): Promise<CampaignReportDTO> {
  const { fromKey, toKey, from, to } = resolveRangeDates(range);
  const timezone = getMarketingTimezone();

  const [events, campaigns] = await Promise.all([
    prisma.campaignEvent.findMany({
      where: {
        companyId,
        occurredAt: { gte: from, lte: to },
        type: {
          in: ["MESSAGE_SENT", "LINK_CLICK", "ORDER_PLACED", "REPLY_RECEIVED", "MESSAGE_DELIVERED"],
        },
      },
      select: {
        id: true,
        type: true,
        occurredAt: true,
        value: true,
        contactId: true,
        recipientId: true,
        metadata: true,
      },
    }),
    prisma.marketingCampaign.findMany({
      where: { companyId, createdAt: { gte: from, lte: to } },
      select: { id: true, createdAt: true, status: true },
    }),
  ]);

  const seriesMap = new Map<string, ReportSeriesPointDTO>();
  let cursor = fromKey;
  let guard = 0;
  while (cursor <= toKey && guard < 400) {
    seriesMap.set(cursor, {
      date: cursor,
      sent: 0,
      clicks: 0,
      conversions: 0,
      revenue: 0,
      reactivated: 0,
      campaigns: 0,
    });
    cursor = addDaysToDateKey(cursor, 1);
    guard += 1;
  }

  let sent = 0;
  let clicks = 0;
  let conversions = 0;
  let revenue = 0;
  let reactivated = 0;
  const conversations = new Set<string>();
  const delivered = new Set<string>();

  for (const event of events) {
    const key = formatDateKeyInZone(event.occurredAt, timezone);
    const point = seriesMap.get(key);
    if (event.type === "MESSAGE_SENT") {
      sent += 1;
      if (point) point.sent += 1;
    } else if (event.type === "LINK_CLICK") {
      clicks += 1;
      if (point) point.clicks += 1;
    } else if (event.type === "ORDER_PLACED") {
      const value = money(event.value);
      conversions += 1;
      revenue += value;
      if (point) {
        point.conversions += 1;
        point.revenue = round2(point.revenue + value);
      }
      const metadata = event.metadata as Record<string, unknown> | null;
      if (metadata?.reactivated === true) {
        reactivated += 1;
        if (point) point.reactivated += 1;
      }
    } else if (event.type === "REPLY_RECEIVED") {
      conversations.add(event.recipientId ?? event.contactId ?? event.id);
    } else if (event.type === "MESSAGE_DELIVERED") {
      delivered.add(event.recipientId ?? event.contactId ?? event.id);
    }
  }
  for (const campaign of campaigns) {
    const key = formatDateKeyInZone(campaign.createdAt, timezone);
    const point = seriesMap.get(key);
    if (point) point.campaigns += 1;
  }

  const activeCampaigns = await prisma.marketingCampaign.count({
    where: { companyId, status: "ACTIVE" },
  });
  const totalCampaigns = await prisma.marketingCampaign.count({ where: { companyId } });

  const series = Array.from(seriesMap.values());
  return {
    from: fromKey,
    to: toKey,
    series,
    totals: {
      campaigns: totalCampaigns,
      activeCampaigns,
      sent,
      delivered: delivered.size,
      clicks,
      menuViews: clicks,
      conversationsStarted: conversations.size,
      orders: conversions,
      reactivatedCustomers: reactivated,
      revenue: round2(revenue),
      averageTicket: conversions > 0 ? round2(revenue / conversions) : 0,
      conversionRate: sent > 0 ? round1((conversions / sent) * 100) : 0,
      revenuePerMessage: sent > 0 ? round2(revenue / sent) : 0,
    },
  };
}

export async function getCampaignComparison(
  companyId: string,
  range?: { from?: string | null; to?: string | null },
): Promise<CampaignComparisonDTO> {
  const hasRange = Boolean(range?.from || range?.to);
  let from: Date | null = null;
  let to: Date | null = null;
  let fromKey: string | null = null;
  let toKey: string | null = null;
  if (hasRange) {
    const resolved = resolveRangeDates(range);
    fromKey = resolved.fromKey;
    toKey = resolved.toKey;
    from = resolved.from;
    to = resolved.to;
  }

  const campaigns = await prisma.marketingCampaign.findMany({
    where: { companyId },
    select: { id: true, name: true, status: true },
    orderBy: { createdAt: "desc" },
  });

  const items: CampaignComparisonItemDTO[] = [];
  for (const campaign of campaigns) {
    const metrics = await computeCampaignMetrics(
      companyId,
      campaign.id,
      hasRange ? { from, to } : undefined,
    );
    if (hasRange && metrics.totalRecipients === 0 && metrics.orders === 0 && metrics.clicks === 0) {
      continue;
    }
    items.push({
      campaignId: campaign.id,
      name: campaign.name,
      status: campaign.status as CampaignStatusValue,
      metrics,
    });
  }

  const pick = (value: (item: CampaignComparisonItemDTO) => number): string | null => {
    let best: CampaignComparisonItemDTO | null = null;
    let bestValue = 0;
    for (const item of items) {
      const current = value(item);
      if (current > bestValue) {
        bestValue = current;
        best = item;
      }
    }
    return best?.campaignId ?? null;
  };

  return {
    from: fromKey,
    to: toKey,
    items,
    winners: {
      topRevenue: pick((item) => item.metrics.revenue),
      topConversion: pick((item) => item.metrics.conversionRate),
      topAccesses: pick((item) => item.metrics.clicks + item.metrics.menuViews),
      topOrders: pick((item) => item.metrics.orders),
      topReturn: pick((item) => item.metrics.revenuePerMessage),
    },
  };
}

export async function getCampaignHistory(
  companyId: string,
  params: {
    page: number;
    pageSize: number;
    campaignId?: string;
    status?: string;
    search?: string;
  },
): Promise<HistoryListResponse> {
  const where: Prisma.CampaignRecipientWhereInput = { companyId };
  if (params.campaignId) where.campaignId = params.campaignId;
  if (params.status) {
    where.status = params.status as Prisma.EnumCampaignRecipientStatusFilter["equals"];
  }
  if (params.search) {
    const search = params.search;
    where.OR = [
      { contact: { name: { contains: search, mode: "insensitive" } } },
      { contact: { pushName: { contains: search, mode: "insensitive" } } },
      { contact: { phone: { contains: search.replace(/\D/g, "") || search } } },
      { campaign: { name: { contains: search, mode: "insensitive" } } },
    ];
  }

  const [total, recipients] = await Promise.all([
    prisma.campaignRecipient.count({ where }),
    prisma.campaignRecipient.findMany({
      where,
      include: {
        campaign: {
          select: {
            id: true,
            name: true,
            instance: { select: { name: true } },
          },
        },
        contact: { select: { id: true, name: true, pushName: true, phone: true } },
        messages: {
          where: { direction: "OUTBOUND" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            evolutionMessageId: true,
            instance: { select: { name: true } },
          },
        },
      },
      orderBy: [{ sentAt: "desc" }, { scheduledAt: "desc" }, { createdAt: "desc" }],
      skip: (params.page - 1) * params.pageSize,
      take: params.pageSize,
    }),
  ]);

  const campaignIds = Array.from(new Set(recipients.map((item) => item.campaignId)));
  const contactIds = Array.from(new Set(recipients.map((item) => item.contactId)));
  const orderEvents =
    campaignIds.length > 0 && contactIds.length > 0
      ? await prisma.campaignEvent.findMany({
          where: {
            companyId,
            type: "ORDER_PLACED",
            campaignId: { in: campaignIds },
            contactId: { in: contactIds },
          },
          select: { campaignId: true, contactId: true, value: true },
        })
      : [];
  const conversionMap = new Map<string, { orders: number; revenue: number }>();
  for (const event of orderEvents) {
    if (!event.contactId) continue;
    const key = `${event.campaignId}:${event.contactId}`;
    const current = conversionMap.get(key) ?? { orders: 0, revenue: 0 };
    current.orders += 1;
    current.revenue = round2(current.revenue + money(event.value));
    conversionMap.set(key, current);
  }

  const items: HistoryRowDTO[] = recipients.map((recipient) => {
    const conversion = conversionMap.get(`${recipient.campaignId}:${recipient.contactId}`);
    return {
      recipientId: recipient.id,
      campaignId: recipient.campaignId,
      campaignName: recipient.campaign.name,
      contactId: recipient.contactId,
      contactName: recipient.contact.name ?? recipient.contact.pushName,
      phone: recipient.contact.phone,
      message: recipient.renderedMessage,
      scheduledAt: recipient.scheduledAt ? recipient.scheduledAt.toISOString() : null,
      sentAt: recipient.sentAt ? recipient.sentAt.toISOString() : null,
      status: recipient.status,
      evolutionMessageId: recipient.messages[0]?.evolutionMessageId ?? null,
      instanceName:
        recipient.messages[0]?.instance?.name ??
        recipient.campaign.instance?.name ??
        null,
      repliedAt: recipient.repliedAt ? recipient.repliedAt.toISOString() : null,
      replyTimeSeconds: recipient.replyTimeSeconds,
      conversionOrders: conversion?.orders ?? 0,
      conversionRevenue: conversion?.revenue ?? 0,
      lastError: recipient.lastError,
    };
  });

  const pagination: PaginationDTO = {
    page: params.page,
    pageSize: params.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
  };
  return { items, pagination };
}

const WEEKDAY_LABELS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

export async function getCampaignInsights(companyId: string): Promise<InsightsDTO> {
  const timezone = getMarketingTimezone();
  const [campaigns, recipients, productViews, soldItems, contacts] = await Promise.all([
    prisma.marketingCampaign.findMany({
      where: { companyId },
      select: { id: true, name: true, messageBody: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.campaignRecipient.findMany({
      where: { companyId, sentAt: { not: null } },
      select: {
        campaignId: true,
        contactId: true,
        sentAt: true,
        repliedAt: true,
      },
      take: 5000,
    }),
    prisma.campaignEvent.findMany({
      where: { companyId, type: "PRODUCT_VIEW" },
      select: { metadata: true },
      take: 5000,
    }),
    prisma.orderItem.findMany({
      where: {
        companyId,
        order: { campaignId: { not: null }, status: "CLOSED" },
      },
      select: {
        productId: true,
        productName: true,
        quantity: true,
        unitPrice: true,
        orderId: true,
      },
      take: 5000,
    }),
    prisma.whatsAppContact.findMany({
      where: { companyId, isGroup: false, totalOrders: { gt: 0 } },
      select: {
        id: true,
        name: true,
        pushName: true,
        phone: true,
        totalOrders: true,
        totalSpent: true,
        lastOrderAt: true,
      },
      orderBy: { totalSpent: "desc" },
      take: 300,
    }),
  ]);

  const orderEvents = await prisma.campaignEvent.findMany({
    where: { companyId, type: "ORDER_PLACED" },
    select: { campaignId: true, contactId: true },
    take: 5000,
  });
  const orderedKeys = new Set(
    orderEvents
      .filter((event) => event.contactId)
      .map((event) => `${event.campaignId}:${event.contactId}`),
  );

  const metricsByCampaign = new Map<
    string,
    { sent: number; replies: number; orders: number; conversions: number; revenue: number }
  >();
  for (const campaign of campaigns) {
    metricsByCampaign.set(campaign.id, {
      sent: 0,
      replies: 0,
      orders: 0,
      conversions: 0,
      revenue: 0,
    });
  }
  for (const recipient of recipients) {
    const entry = metricsByCampaign.get(recipient.campaignId);
    if (!entry) continue;
    entry.sent += 1;
    if (recipient.repliedAt) entry.replies += 1;
    if (orderedKeys.has(`${recipient.campaignId}:${recipient.contactId}`)) {
      entry.orders += 1;
    }
  }

  const campaignMetrics = await Promise.all(
    campaigns.map(async (campaign) => ({
      campaign,
      metrics: await computeCampaignMetrics(companyId, campaign.id),
    })),
  );
  for (const entry of campaignMetrics) {
    const base = metricsByCampaign.get(entry.campaign.id);
    if (base) {
      base.orders = entry.metrics.orders;
      base.revenue = entry.metrics.revenue;
      base.replies = entry.metrics.conversationsStarted;
    }
  }

  const hourBuckets = new Map<number, { sent: number; success: number }>();
  const weekdayBuckets = new Map<number, { sent: number; success: number }>();
  for (const recipient of recipients) {
    if (!recipient.sentAt) continue;
    const parts = getZonedParts(recipient.sentAt, timezone);
    const success =
      Boolean(recipient.repliedAt) ||
      orderedKeys.has(`${recipient.campaignId}:${recipient.contactId}`);
    const hour = hourBuckets.get(parts.hour) ?? { sent: 0, success: 0 };
    hour.sent += 1;
    if (success) hour.success += 1;
    hourBuckets.set(parts.hour, hour);
    const weekday = weekdayBuckets.get(parts.weekday) ?? { sent: 0, success: 0 };
    weekday.sent += 1;
    if (success) weekday.success += 1;
    weekdayBuckets.set(parts.weekday, weekday);
  }

  const pickBestHour = (): BestTimeInsightDTO => {
    let bestHour: number | null = null;
    let bestRate = 0;
    let bestSample = 0;
    for (const [hour, bucket] of hourBuckets) {
      if (bucket.sent === 0) continue;
      const rate = bucket.success / bucket.sent;
      if (
        rate > bestRate ||
        (rate === bestRate && rate > 0 && bucket.sent > bestSample)
      ) {
        bestRate = rate;
        bestHour = hour;
        bestSample = bucket.sent;
      }
    }
    if (bestHour === null) {
      return { hour: null, label: "Sem dados suficientes", rate: 0, sample: 0 };
    }
    return {
      hour: bestHour,
      label: `${String(bestHour).padStart(2, "0")}:00–${String((bestHour + 1) % 24).padStart(2, "0")}:00`,
      rate: round1(bestRate * 100),
      sample: bestSample,
    };
  };

  const pickBestWeekday = (): BestWeekdayInsightDTO => {
    let bestWeekday: number | null = null;
    let bestRate = 0;
    let bestSample = 0;
    for (const [weekday, bucket] of weekdayBuckets) {
      if (bucket.sent === 0) continue;
      const rate = bucket.success / bucket.sent;
      if (
        rate > bestRate ||
        (rate === bestRate && rate > 0 && bucket.sent > bestSample)
      ) {
        bestRate = rate;
        bestWeekday = weekday;
        bestSample = bucket.sent;
      }
    }
    if (bestWeekday === null) {
      return { weekday: null, label: "Sem dados suficientes", rate: 0, sample: 0 };
    }
    return {
      weekday: bestWeekday,
      label: WEEKDAY_LABELS[bestWeekday] ?? String(bestWeekday),
      rate: round1(bestRate * 100),
      sample: bestSample,
    };
  };

  const topCampaignsByConversion: TopCampaignInsightDTO[] = campaignMetrics
    .filter((entry) => entry.metrics.sent > 0)
    .sort(
      (a, b) =>
        b.metrics.conversionRate - a.metrics.conversionRate ||
        b.metrics.revenue - a.metrics.revenue,
    )
    .slice(0, 5)
    .map((entry) => ({
      campaignId: entry.campaign.id,
      name: entry.campaign.name,
      conversionRate: entry.metrics.conversionRate,
      revenue: entry.metrics.revenue,
      sent: entry.metrics.sent,
      orders: entry.metrics.orders,
    }));

  const topMessages: TopMessageInsightDTO[] = campaignMetrics
    .filter((entry) => entry.metrics.sent > 0)
    .map((entry) => {
      const base = metricsByCampaign.get(entry.campaign.id);
      const replies = entry.metrics.conversationsStarted;
      return {
        campaignId: entry.campaign.id,
        name: entry.campaign.name,
        snippet: entry.campaign.messageBody.replace(/\s+/g, " ").trim().slice(0, 100),
        replyRate:
          entry.metrics.sent > 0
            ? round1((replies / entry.metrics.sent) * 100)
            : 0,
        conversionRate: entry.metrics.conversionRate,
        replies,
        sent: base?.sent ?? entry.metrics.sent,
      };
    })
    .sort((a, b) => b.replyRate - a.replyRate || b.conversionRate - a.conversionRate)
    .slice(0, 5);

  const viewedMap = new Map<string, TopProductInsightDTO>();
  for (const event of productViews) {
    const metadata = event.metadata as Record<string, unknown> | null;
    const productName =
      typeof metadata?.productName === "string" && metadata.productName.trim()
        ? metadata.productName.trim()
        : "Produto";
    const productId =
      typeof metadata?.productId === "string" ? metadata.productId : null;
    const key = productId ?? productName.toLowerCase();
    const current = viewedMap.get(key) ?? {
      productId,
      productName,
      views: 0,
      orders: 0,
      quantity: 0,
      revenue: 0,
    };
    current.views += 1;
    viewedMap.set(key, current);
  }
  const topViewedProducts = Array.from(viewedMap.values())
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  const soldMap = new Map<
    string,
    { productId: string; productName: string; quantity: number; revenue: number; orderIds: Set<string> }
  >();
  for (const item of soldItems) {
    const key = item.productId;
    const current =
      soldMap.get(key) ??
      {
        productId: item.productId,
        productName: item.productName,
        quantity: 0,
        revenue: 0,
        orderIds: new Set<string>(),
      };
    current.quantity += item.quantity;
    current.revenue = round2(current.revenue + Number(item.unitPrice) * item.quantity);
    current.orderIds.add(item.orderId);
    soldMap.set(key, current);
  }
  const topSoldProducts: TopProductInsightDTO[] = Array.from(soldMap.values())
    .map((entry) => ({
      productId: entry.productId,
      productName: entry.productName,
      views: 0,
      orders: entry.orderIds.size,
      quantity: entry.quantity,
      revenue: entry.revenue,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, 5);

  const now = Date.now();
  const potentialCustomers: PotentialCustomerInsightDTO[] = contacts
    .map((contact) => {
      const days = contact.lastOrderAt
        ? Math.max(0, Math.floor((now - contact.lastOrderAt.getTime()) / 86400000))
        : null;
      const totalSpent = money(contact.totalSpent);
      const score = round2(
        totalSpent / 10 +
          contact.totalOrders * 5 +
          (days !== null ? Math.min(days, 180) / 10 : 0),
      );
      const reason =
        days === null
          ? `${contact.totalOrders} pedido(s) · sem data recente`
          : days >= 30
            ? `${contact.totalOrders} pedido(s) · inativo há ${days} dias`
            : `${contact.totalOrders} pedido(s) · comprou há ${days} dias`;
      return {
        contactId: contact.id,
        name: contact.name ?? contact.pushName,
        phone: contact.phone,
        totalOrders: contact.totalOrders,
        totalSpent,
        daysSinceLastOrder: days,
        score,
        reason,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const bestHour = pickBestHour();
  const bestWeekday = pickBestWeekday();
  const recommendations: string[] = [];
  if (bestHour.hour !== null) {
    recommendations.push(
      `Envie campanhas por volta das ${String(bestHour.hour).padStart(2, "0")}h: é o horário com maior taxa de resposta (${bestHour.rate}%).`,
    );
  }
  if (bestWeekday.weekday !== null) {
    recommendations.push(
      `${bestWeekday.label} é o melhor dia da semana para suas campanhas (${bestWeekday.rate}% de resposta).`,
    );
  }
  if (topCampaignsByConversion[0]) {
    recommendations.push(
      `A campanha "${topCampaignsByConversion[0].name}" tem a melhor conversão (${topCampaignsByConversion[0].conversionRate}%). Considere duplicá-la.`,
    );
  }
  if (potentialCustomers.length > 0) {
    recommendations.push(
      `Existem ${potentialCustomers.length} clientes com alto potencial de retorno; priorize os que estão sem comprar há mais tempo.`,
    );
  }
  if (campaigns.length === 0) {
    recommendations.push(
      "Crie sua primeira campanha de reativação para começar a medir retorno financeiro.",
    );
  }

  return {
    provider: "rules",
    generatedAt: new Date().toISOString(),
    bestHour,
    bestWeekday,
    topCampaignsByConversion,
    topMessages,
    topViewedProducts,
    topSoldProducts,
    potentialCustomers,
    recommendations,
  };
}

export async function getMarketingOverview(companyId: string): Promise<MarketingOverviewDTO> {
  const [campaigns, contacts, instanceTotal, instanceConnected, report, insights] =
    await Promise.all([
      prisma.marketingCampaign.findMany({
        where: { companyId },
        select: { id: true, status: true },
      }),
      ContactService.getSummary(companyId),
      prisma.whatsAppInstance.count({ where: { companyId } }),
      prisma.whatsAppInstance.count({ where: { companyId, status: "CONNECTED" } }),
      getCampaignReport(companyId),
      getCampaignInsights(companyId),
    ]);

  const statusCounts: Record<CampaignStatusValue, number> = {
    DRAFT: 0,
    ACTIVE: 0,
    PAUSED: 0,
    FINISHED: 0,
  };
  for (const campaign of campaigns) {
    statusCounts[campaign.status as CampaignStatusValue] += 1;
  }

  const totals = report.totals;

  return {
    totals,
    campaignStatusCounts: statusCounts,
    contacts,
    instances: { total: instanceTotal, connected: instanceConnected },
    recentCampaigns: [],
    series: report.series,
    insights,
  };
}

export function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, "0")}h`;
}

export function formatInsightDate(date: Date): string {
  return formatDateKeyInZone(date);
}

export { formatTimeInZone, dateKeyFromDbDate, weekdayOfDateKey };
