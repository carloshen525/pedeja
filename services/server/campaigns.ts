import { randomBytes, randomUUID } from "node:crypto";
import { Prisma, type MarketingCampaign, type WhatsAppContact } from "@prisma/client";
import { ApiError } from "@/lib/http";
import { getConfiguredAppUrl } from "@/lib/app-url";
import {
  addDaysToDateKey,
  buildTrackingUrl,
  buildShortTrackingPath,
  dateKeyFromDbDate,
  dbDateFromDateKey,
  digitsOnlyToDisplayPhone,
  firstNameOf,
  formatDateKeyInZone,
  formatTimeInZone,
  getMarketingTimezone,
  parseDateKeyParts,
  parseTimeToMinutes,
  renderCampaignMessage,
  weekdayOfDateKey,
  zonedDateTimeToUtc,
} from "@/lib/marketing-utils";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slug";
import {
  buildFunnel,
  computeCampaignMetrics,
  toCampaignEventDTO,
  type MetricsRange,
} from "@/services/server/campaign-analytics";
import { ContactService } from "@/services/server/contacts";
import { ensureMenuConfig } from "@/services/server/menu";
import type {
  CampaignDTO,
  CampaignDetailResponse,
  CampaignInput,
  CampaignListResponse,
  CampaignMetricsDTO,
  CampaignRecipientDTO,
  CampaignSegmentValue,
  CampaignStatusValue,
} from "@/types/marketing-intelligent";

const campaignInclude = {
  template: { select: { id: true, name: true } },
  instance: { select: { id: true, name: true, status: true, isDefault: true } },
} satisfies Prisma.MarketingCampaignInclude;

type CampaignWithRelations = Prisma.MarketingCampaignGetPayload<{
  include: typeof campaignInclude;
}>;

export function getAbsoluteAppBaseUrl(): string {
  const configured = getConfiguredAppUrl();
  if (configured) return configured;
  const port = process.env.PORT || "3000";
  return `http://localhost:${port}`;
}

async function resolveMenuSlug(companyId: string): Promise<string> {
  const menu = await ensureMenuConfig(companyId);
  return menu.slug;
}

function trackingUrlsFor(
  campaign: Pick<MarketingCampaign, "trackingCode" | "linkPath">,
  menuSlug: string,
): { path: string; baseUrl: string; shortPath: string } {
  const path = campaign.linkPath?.startsWith("/")
    ? campaign.linkPath
    : `/cardapio/${menuSlug}`;
  return {
    path,
    baseUrl: buildTrackingUrl(getAbsoluteAppBaseUrl(), path, campaign.trackingCode),
    shortPath: buildShortTrackingPath(campaign.trackingCode),
  };
}

function toCampaignDTO(
  campaign: CampaignWithRelations,
  menuSlug: string,
  metrics?: CampaignMetricsDTO,
): CampaignDTO {
  const links = trackingUrlsFor(campaign, menuSlug);
  return {
    id: campaign.id,
    companyId: campaign.companyId,
    name: campaign.name,
    description: campaign.description,
    status: campaign.status as CampaignStatusValue,
    trackingCode: campaign.trackingCode,
    templateId: campaign.templateId,
    templateName: campaign.template?.name ?? null,
    messageBody: campaign.messageBody,
    segment: campaign.segment as CampaignSegmentValue,
    segmentRules:
      campaign.segmentRules &&
      typeof campaign.segmentRules === "object" &&
      !Array.isArray(campaign.segmentRules)
        ? (campaign.segmentRules as Record<string, unknown>)
        : null,
    inactiveDays: campaign.inactiveDays,
    startDate: campaign.startDate ? dateKeyFromDbDate(campaign.startDate) : null,
    endDate: campaign.endDate ? dateKeyFromDbDate(campaign.endDate) : null,
    startTime: campaign.startTime,
    endTime: campaign.endTime,
    weekdays: campaign.weekdays,
    dailyLimit: campaign.dailyLimit,
    intervalMinSeconds: campaign.intervalMinSeconds,
    intervalMaxSeconds: campaign.intervalMaxSeconds,
    minIntervalDays: campaign.minIntervalDays,
    instanceId: campaign.instanceId,
    instanceName: campaign.instance?.name ?? null,
    linkPath: campaign.linkPath,
    totalAudience: campaign.totalAudience,
    launchedAt: campaign.launchedAt ? campaign.launchedAt.toISOString() : null,
    finishedAt: campaign.finishedAt ? campaign.finishedAt.toISOString() : null,
    createdAt: campaign.createdAt.toISOString(),
    updatedAt: campaign.updatedAt.toISOString(),
    trackingBaseUrl: links.baseUrl,
    trackingShortUrl: links.shortPath,
    ...(metrics ? { metrics } : {}),
  };
}

function parseCampaignDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = dbDateFromDateKey(value);
  if (!parsed) {
    throw new ApiError(422, "Data inválida. Use o formato AAAA-MM-DD.", "INVALID_DATE");
  }
  return parsed;
}

interface ValidatedCampaignFields {
  name: string;
  description: string | null;
  messageBody: string;
  templateId: string | null;
  segment: CampaignSegmentValue;
  segmentRules: Prisma.InputJsonValue | typeof Prisma.JsonNull | null;
  inactiveDays: number | null;
  startDate: Date | null;
  endDate: Date | null;
  startTime: string;
  endTime: string;
  weekdays: number[];
  dailyLimit: number;
  intervalMinSeconds: number;
  intervalMaxSeconds: number;
  minIntervalDays: number | null;
  instanceId: string | null;
  linkPath: string | null;
}

async function validateCampaignFields(
  companyId: string,
  input: CampaignInput,
): Promise<ValidatedCampaignFields> {
  const name = input.name.trim();
  const messageBody = input.messageBody.trim();
  if (name.length < 2) {
    throw new ApiError(422, "Informe o nome da campanha.", "INVALID_CAMPAIGN");
  }
  if (!messageBody) {
    throw new ApiError(422, "Informe a mensagem da campanha.", "INVALID_CAMPAIGN");
  }

  const startDate = parseCampaignDate(input.startDate ?? null);
  const endDate = parseCampaignDate(input.endDate ?? null);
  if (startDate && endDate && startDate > endDate) {
    throw new ApiError(
      422,
      "A data final não pode ser anterior à data inicial.",
      "INVALID_DATE_RANGE",
    );
  }

  const startTime = input.startTime ?? "09:00";
  const endTime = input.endTime ?? "18:00";
  if (parseTimeToMinutes(startTime) >= parseTimeToMinutes(endTime)) {
    throw new ApiError(
      422,
      "O horário inicial deve ser anterior ao horário final.",
      "INVALID_TIME_RANGE",
    );
  }

  const weekdays = Array.from(new Set(input.weekdays ?? [0, 1, 2, 3, 4, 5, 6])).sort();
  if (weekdays.length === 0 || weekdays.some((day) => day < 0 || day > 6 || !Number.isInteger(day))) {
    throw new ApiError(422, "Selecione ao menos um dia da semana válido.", "INVALID_WEEKDAYS");
  }

  const intervalMinSeconds = input.intervalMinSeconds ?? 30;
  const intervalMaxSeconds = input.intervalMaxSeconds ?? 90;
  if (
    !Number.isInteger(intervalMinSeconds) ||
    !Number.isInteger(intervalMaxSeconds) ||
    intervalMinSeconds < 1 ||
    intervalMaxSeconds < intervalMinSeconds
  ) {
    throw new ApiError(
      422,
      "Intervalo inválido. O intervalo mínimo deve ser ao menos 1 segundo e menor ou igual ao máximo.",
      "INVALID_INTERVAL",
    );
  }

  const dailyLimit = input.dailyLimit ?? 200;
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1) {
    throw new ApiError(422, "O limite diário deve ser ao menos 1.", "INVALID_DAILY_LIMIT");
  }

  let templateId: string | null = input.templateId ?? null;
  if (templateId) {
    const template = await prisma.campaignTemplate.findFirst({
      where: { id: templateId, companyId },
      select: { id: true },
    });
    if (!template) {
      throw new ApiError(422, "Modelo de mensagem não encontrado.", "TEMPLATE_NOT_FOUND");
    }
  } else {
    templateId = null;
  }

  let instanceId: string | null = input.instanceId ?? null;
  if (instanceId) {
    const instance = await prisma.whatsAppInstance.findFirst({
      where: { id: instanceId, companyId },
      select: { id: true },
    });
    if (!instance) {
      throw new ApiError(422, "Instância do WhatsApp não encontrada.", "INSTANCE_NOT_FOUND");
    }
  } else {
    instanceId = null;
  }

  const inactiveDays =
    input.inactiveDays !== undefined && input.inactiveDays !== null
      ? Math.max(1, Math.floor(input.inactiveDays))
      : null;
  const minIntervalDays =
    input.minIntervalDays !== undefined && input.minIntervalDays !== null
      ? Math.max(0, Math.floor(input.minIntervalDays))
      : null;

  let segmentRules: Prisma.InputJsonValue | null = null;
  if (input.segmentRules && typeof input.segmentRules === "object") {
    segmentRules = input.segmentRules as Prisma.InputJsonValue;
  }

  const linkPath: string | null = input.linkPath ?? null;
  if (linkPath && !linkPath.startsWith("/")) {
    throw new ApiError(422, "O caminho do link deve começar com /.", "INVALID_LINK_PATH");
  }

  return {
    name,
    description: input.description?.trim() || null,
    messageBody,
    templateId,
    segment: input.segment ?? "ALL",
    segmentRules,
    inactiveDays,
    startDate,
    endDate,
    startTime,
    endTime,
    weekdays,
    dailyLimit,
    intervalMinSeconds,
    intervalMaxSeconds,
    minIntervalDays,
    instanceId,
    linkPath,
  };
}

async function generateUniqueTrackingCode(
  companyId: string,
  base: string,
): Promise<string> {
  const root = slugify(base).slice(0, 40).replace(/-+$/g, "") || "campanha";
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const suffix = randomBytes(2).toString("hex");
    const candidate = `${root}-${suffix}`;
    const existing = await prisma.marketingCampaign.findUnique({
      where: { companyId_trackingCode: { companyId, trackingCode: candidate } },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  return `${root}-${randomBytes(5).toString("hex")}`;
}

async function assertTrackingCodeAvailable(
  companyId: string,
  trackingCode: string,
  excludeCampaignId?: string,
): Promise<void> {
  const existing = await prisma.marketingCampaign.findFirst({
    where: {
      companyId,
      trackingCode,
      ...(excludeCampaignId ? { id: { not: excludeCampaignId } } : {}),
    },
    select: { id: true },
  });
  if (existing) {
    throw new ApiError(
      409,
      "Este código de rastreamento já está em uso nesta empresa.",
      "TRACKING_CODE_IN_USE",
    );
  }
}

export function buildScheduleSlots(
  campaign: Pick<
    MarketingCampaign,
    | "startDate"
    | "endDate"
    | "startTime"
    | "endTime"
    | "weekdays"
    | "dailyLimit"
    | "intervalMinSeconds"
    | "intervalMaxSeconds"
  >,
  count: number,
  now: Date = new Date(),
): Date[] {
  if (count <= 0) return [];
  const timezone = getMarketingTimezone();
  const todayKey = formatDateKeyInZone(now, timezone);
  const campaignStartKey = campaign.startDate
    ? dateKeyFromDbDate(campaign.startDate)
    : todayKey;
  const startKey = campaignStartKey < todayKey ? todayKey : campaignStartKey;
  const endKey = campaign.endDate ? dateKeyFromDbDate(campaign.endDate) : null;

  if (endKey && endKey < todayKey) return [];

  const startMinutes = parseTimeToMinutes(campaign.startTime);
  const endMinutes = parseTimeToMinutes(campaign.endTime);
  if (startMinutes >= endMinutes) return [];

  const allowedWeekdays = new Set(campaign.weekdays);
  const slots: Date[] = [];
  let dayKey = startKey;
  let guard = 0;

  while (slots.length < count && guard < 800) {
    guard += 1;
    if (endKey && dayKey > endKey) break;
    const weekday = weekdayOfDateKey(dayKey);
    if (weekday !== null && allowedWeekdays.has(weekday)) {
      const parts = parseDateKeyParts(dayKey);
      if (parts) {
        const dayStart = zonedDateTimeToUtc(
          parts.year,
          parts.month,
          parts.day,
          Math.floor(startMinutes / 60),
          startMinutes % 60,
          timezone,
        );
        const dayEnd = zonedDateTimeToUtc(
          parts.year,
          parts.month,
          parts.day,
          Math.floor(endMinutes / 60),
          endMinutes % 60,
          timezone,
        );
        let cursor = dayStart.getTime();
        if (dayKey === todayKey && now.getTime() > cursor) {
          cursor = now.getTime();
        }
        let perDay = 0;
        while (
          slots.length < count &&
          perDay < campaign.dailyLimit &&
          cursor <= dayEnd.getTime()
        ) {
          slots.push(new Date(cursor));
          perDay += 1;
          if (slots.length >= count) break;
          const minSeconds = Math.max(1, campaign.intervalMinSeconds);
          const maxSeconds = Math.max(minSeconds, campaign.intervalMaxSeconds);
          const delaySeconds =
            minSeconds + Math.random() * (maxSeconds - minSeconds);
          cursor += Math.max(1000, Math.round(delaySeconds * 1000));
        }
      }
    }
    dayKey = addDaysToDateKey(dayKey, 1);
  }

  return slots;
}

export function renderCampaignForContact(
  campaign: Pick<MarketingCampaign, "messageBody" | "trackingCode">,
  contact: Pick<
    WhatsAppContact,
    "name" | "pushName" | "phone" | "lastOrderAt" | "lastOrderValue"
  >,
  companyName: string,
  trackingUrl: string,
  now: Date = new Date(),
): string {
  const timezone = getMarketingTimezone();
  const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
    timeZone: timezone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const currencyFormatter = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
  const name = contact.name ?? contact.pushName ?? "";
  const daysSinceOrder = contact.lastOrderAt
    ? Math.max(
        0,
        Math.floor((now.getTime() - contact.lastOrderAt.getTime()) / 86400000),
      )
    : null;

  const rendered = renderCampaignMessage(campaign.messageBody, {
    nome: name,
    primeiro_nome: firstNameOf(name),
    empresa: companyName,
    telefone: digitsOnlyToDisplayPhone(contact.phone),
    data: dateFormatter.format(now),
    hora: formatTimeInZone(now, timezone),
    ultimo_pedido: contact.lastOrderAt
      ? dateFormatter.format(contact.lastOrderAt)
      : null,
    dias_sem_comprar: daysSinceOrder ?? null,
    valor_ultimo_pedido:
      contact.lastOrderValue !== null
        ? currencyFormatter.format(Number(contact.lastOrderValue))
        : null,
    link: trackingUrl,
  });

  const templateHasLink = /\{\{\s*link\s*\}\}/i.test(campaign.messageBody);
  if (!templateHasLink && trackingUrl && !rendered.includes(trackingUrl)) {
    return `${rendered}\n\n${trackingUrl}`;
  }
  return rendered;
}

function toRecipientDTO(
  recipient: {
    id: string;
    contactId: string;
    status: string;
    scheduledAt: Date | null;
    sentAt: Date | null;
    deliveredAt: Date | null;
    readAt: Date | null;
    repliedAt: Date | null;
    replyTimeSeconds: number | null;
    attempts: number;
    lastError: string | null;
    renderedMessage: string | null;
    trackingUrl: string | null;
    contact: { name: string | null; pushName: string | null; phone: string };
  },
): CampaignRecipientDTO {
  return {
    id: recipient.id,
    contactId: recipient.contactId,
    contactName: recipient.contact.name ?? recipient.contact.pushName,
    phone: recipient.contact.phone,
    status: recipient.status as CampaignRecipientDTO["status"],
    scheduledAt: recipient.scheduledAt ? recipient.scheduledAt.toISOString() : null,
    sentAt: recipient.sentAt ? recipient.sentAt.toISOString() : null,
    deliveredAt: recipient.deliveredAt ? recipient.deliveredAt.toISOString() : null,
    readAt: recipient.readAt ? recipient.readAt.toISOString() : null,
    repliedAt: recipient.repliedAt ? recipient.repliedAt.toISOString() : null,
    replyTimeSeconds: recipient.replyTimeSeconds,
    attempts: recipient.attempts,
    lastError: recipient.lastError,
    renderedMessage: recipient.renderedMessage,
    trackingUrl: recipient.trackingUrl,
  };
}

export class CampaignService {
  static async list(
    companyId: string,
    params: {
      page: number;
      pageSize: number;
      status?: CampaignStatusValue;
      search?: string;
    },
  ): Promise<CampaignListResponse> {
    const where: Prisma.MarketingCampaignWhereInput = { companyId };
    if (params.status) where.status = params.status;
    if (params.search) {
      where.OR = [
        { name: { contains: params.search, mode: "insensitive" } },
        { description: { contains: params.search, mode: "insensitive" } },
      ];
    }
    const [total, campaigns, menuSlug] = await Promise.all([
      prisma.marketingCampaign.count({ where }),
      prisma.marketingCampaign.findMany({
        where,
        include: campaignInclude,
        orderBy: { createdAt: "desc" },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      resolveMenuSlug(companyId),
    ]);

    const items: CampaignDTO[] = [];
    for (const campaign of campaigns) {
      const metrics = await computeCampaignMetrics(companyId, campaign.id);
      items.push(toCampaignDTO(campaign, menuSlug, metrics));
    }

    return {
      items,
      pagination: {
        page: params.page,
        pageSize: params.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
      },
    };
  }

  static async getRaw(companyId: string, campaignId: string): Promise<CampaignWithRelations> {
    const campaign = await prisma.marketingCampaign.findFirst({
      where: { id: campaignId, companyId },
      include: campaignInclude,
    });
    if (!campaign) {
      throw new ApiError(404, "Campanha não encontrada.", "CAMPAIGN_NOT_FOUND");
    }
    return campaign;
  }

  static async getDetail(
    companyId: string,
    campaignId: string,
  ): Promise<CampaignDetailResponse> {
    const campaign = await CampaignService.getRaw(companyId, campaignId);
    const menuSlug = await resolveMenuSlug(companyId);
    const [metrics, recipients, events] = await Promise.all([
      computeCampaignMetrics(companyId, campaignId),
      prisma.campaignRecipient.findMany({
        where: { companyId, campaignId },
        include: { contact: { select: { name: true, pushName: true, phone: true } } },
        orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
        take: 300,
      }),
      prisma.campaignEvent.findMany({
        where: { companyId, campaignId },
        include: {
          campaign: { select: { name: true } },
          contact: { select: { name: true } },
        },
        orderBy: { occurredAt: "desc" },
        take: 100,
      }),
    ]);

    return {
      campaign: toCampaignDTO(campaign, menuSlug, metrics),
      metrics,
      funnel: buildFunnel(metrics),
      recipients: recipients.map(toRecipientDTO),
      recentEvents: events.map(toCampaignEventDTO),
      menuSlug,
    };
  }

  static async create(companyId: string, input: CampaignInput): Promise<CampaignDTO> {
    const fields = await validateCampaignFields(companyId, input);
    let trackingCode: string;
    if (input.trackingCode) {
      trackingCode = input.trackingCode.trim().toLowerCase();
      await assertTrackingCodeAvailable(companyId, trackingCode);
    } else {
      trackingCode = await generateUniqueTrackingCode(companyId, fields.name);
    }

    const campaign = await prisma.marketingCampaign
      .create({
        data: {
          companyId,
          name: fields.name,
          description: fields.description,
          messageBody: fields.messageBody,
          templateId: fields.templateId,
          segment: fields.segment,
          segmentRules: fields.segmentRules ?? Prisma.JsonNull,
          inactiveDays: fields.inactiveDays,
          startDate: fields.startDate,
          endDate: fields.endDate,
          startTime: fields.startTime,
          endTime: fields.endTime,
          weekdays: fields.weekdays,
          dailyLimit: fields.dailyLimit,
          intervalMinSeconds: fields.intervalMinSeconds,
          intervalMaxSeconds: fields.intervalMaxSeconds,
          minIntervalDays: fields.minIntervalDays,
          instanceId: fields.instanceId,
          linkPath: fields.linkPath,
          trackingCode,
          status: "DRAFT",
        },
        include: campaignInclude,
      })
      .catch((error: unknown) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          throw new ApiError(
            409,
            "Este código de rastreamento já está em uso nesta empresa.",
            "TRACKING_CODE_IN_USE",
          );
        }
        throw error;
      });

    const menuSlug = await resolveMenuSlug(companyId);
    return toCampaignDTO(campaign, menuSlug);
  }

  static async update(
    companyId: string,
    campaignId: string,
    input: Partial<CampaignInput>,
  ): Promise<CampaignDTO> {
    const current = await CampaignService.getRaw(companyId, campaignId);
    if (current.status !== "DRAFT") {
      throw new ApiError(
        409,
        "Somente campanhas em rascunho podem ser editadas. Duplique a campanha para alterar.",
        "CAMPAIGN_NOT_EDITABLE",
      );
    }

    const merged: CampaignInput = {
      name: input.name ?? current.name,
      description: input.description !== undefined ? input.description : current.description,
      messageBody: input.messageBody ?? current.messageBody,
      templateId: input.templateId !== undefined ? input.templateId : current.templateId,
      segment: input.segment ?? (current.segment as CampaignSegmentValue),
      segmentRules:
        input.segmentRules !== undefined
          ? input.segmentRules
          : ((current.segmentRules as Record<string, unknown> | null) ?? null),
      inactiveDays: input.inactiveDays !== undefined ? input.inactiveDays : current.inactiveDays,
      startDate:
        input.startDate !== undefined
          ? input.startDate
          : current.startDate
            ? dateKeyFromDbDate(current.startDate)
            : null,
      endDate:
        input.endDate !== undefined
          ? input.endDate
          : current.endDate
            ? dateKeyFromDbDate(current.endDate)
            : null,
      startTime: input.startTime ?? current.startTime,
      endTime: input.endTime ?? current.endTime,
      weekdays: input.weekdays ?? current.weekdays,
      dailyLimit: input.dailyLimit ?? current.dailyLimit,
      intervalMinSeconds: input.intervalMinSeconds ?? current.intervalMinSeconds,
      intervalMaxSeconds: input.intervalMaxSeconds ?? current.intervalMaxSeconds,
      minIntervalDays:
        input.minIntervalDays !== undefined
          ? input.minIntervalDays
          : current.minIntervalDays,
      instanceId:
        input.instanceId !== undefined ? input.instanceId : current.instanceId,
      linkPath: input.linkPath !== undefined ? input.linkPath : current.linkPath,
    };

    const fields = await validateCampaignFields(companyId, merged);
    let trackingCode = current.trackingCode;
    if (input.trackingCode && input.trackingCode.trim().toLowerCase() !== current.trackingCode) {
      trackingCode = input.trackingCode.trim().toLowerCase();
      await assertTrackingCodeAvailable(companyId, trackingCode, current.id);
    }

    const updated = await prisma.marketingCampaign.update({
      where: { id: current.id },
      data: {
        name: fields.name,
        description: fields.description,
        messageBody: fields.messageBody,
        templateId: fields.templateId,
        segment: fields.segment,
        segmentRules: fields.segmentRules ?? Prisma.JsonNull,
        inactiveDays: fields.inactiveDays,
        startDate: fields.startDate,
        endDate: fields.endDate,
        startTime: fields.startTime,
        endTime: fields.endTime,
        weekdays: fields.weekdays,
        dailyLimit: fields.dailyLimit,
        intervalMinSeconds: fields.intervalMinSeconds,
        intervalMaxSeconds: fields.intervalMaxSeconds,
        minIntervalDays: fields.minIntervalDays,
        instanceId: fields.instanceId,
        linkPath: fields.linkPath,
        trackingCode,
      },
      include: campaignInclude,
    });

    const menuSlug = await resolveMenuSlug(companyId);
    return toCampaignDTO(updated, menuSlug);
  }

  static async duplicate(companyId: string, campaignId: string): Promise<CampaignDTO> {
    const current = await CampaignService.getRaw(companyId, campaignId);
    const baseName = `${current.name} (cópia)`.slice(0, 120);
    const trackingCode = await generateUniqueTrackingCode(companyId, baseName);
    const duplicated = await prisma.marketingCampaign.create({
      data: {
        companyId,
        name: baseName,
        description: current.description,
        status: "DRAFT",
        trackingCode,
        templateId: current.templateId,
        messageBody: current.messageBody,
        segment: current.segment,
        segmentRules: (current.segmentRules ?? Prisma.JsonNull) as Prisma.InputJsonValue | typeof Prisma.JsonNull,
        inactiveDays: current.inactiveDays,
        startDate: current.startDate,
        endDate: current.endDate,
        startTime: current.startTime,
        endTime: current.endTime,
        weekdays: current.weekdays,
        dailyLimit: current.dailyLimit,
        intervalMinSeconds: current.intervalMinSeconds,
        intervalMaxSeconds: current.intervalMaxSeconds,
        minIntervalDays: current.minIntervalDays,
        instanceId: current.instanceId,
        linkPath: current.linkPath,
        totalAudience: 0,
      },
      include: campaignInclude,
    });
    const menuSlug = await resolveMenuSlug(companyId);
    return toCampaignDTO(duplicated, menuSlug);
  }

  static async activate(companyId: string, campaignId: string): Promise<CampaignDTO> {
    const campaign = await CampaignService.getRaw(companyId, campaignId);

    if (campaign.status === "FINISHED") {
      throw new ApiError(
        409,
        "Campanhas finalizadas não podem ser reativadas. Duplique a campanha para criar uma nova.",
        "CAMPAIGN_FINISHED",
      );
    }
    const menuSlug = await resolveMenuSlug(companyId);
    if (campaign.status === "ACTIVE") {
      return toCampaignDTO(campaign, menuSlug);
    }
    if (campaign.status === "PAUSED") {
      const resumed = await prisma.marketingCampaign.update({
        where: { id: campaign.id },
        data: {
          status: "ACTIVE",
          launchedAt: campaign.launchedAt ?? new Date(),
        },
        include: campaignInclude,
      });
      return toCampaignDTO(resumed, menuSlug);
    }

    await validateCampaignFields(companyId, {
      name: campaign.name,
      description: campaign.description,
      messageBody: campaign.messageBody,
      templateId: campaign.templateId,
      segment: campaign.segment as CampaignSegmentValue,
      segmentRules: (campaign.segmentRules as Record<string, unknown> | null) ?? null,
      inactiveDays: campaign.inactiveDays,
      startDate: campaign.startDate ? dateKeyFromDbDate(campaign.startDate) : null,
      endDate: campaign.endDate ? dateKeyFromDbDate(campaign.endDate) : null,
      startTime: campaign.startTime,
      endTime: campaign.endTime,
      weekdays: campaign.weekdays,
      dailyLimit: campaign.dailyLimit,
      intervalMinSeconds: campaign.intervalMinSeconds,
      intervalMaxSeconds: campaign.intervalMaxSeconds,
      minIntervalDays: campaign.minIntervalDays,
      instanceId: campaign.instanceId,
      linkPath: campaign.linkPath,
    });

    if (campaign.endDate && dateKeyFromDbDate(campaign.endDate) < formatDateKeyInZone(new Date())) {
      throw new ApiError(
        422,
        "A data final da campanha já passou. Atualize o período antes de ativar.",
        "CAMPAIGN_ENDED",
      );
    }

    const audience = await ContactService.getAudience(
      companyId,
      campaign.segment as CampaignSegmentValue,
      campaign.inactiveDays,
      (campaign.segmentRules as Record<string, unknown> | null) ?? null,
    );
    if (audience.length === 0) {
      throw new ApiError(
        422,
        "Nenhum cliente encontrado para a segmentação escolhida. Sincronize seus contatos ou ajuste a segmentação.",
        "EMPTY_AUDIENCE",
      );
    }

    const marketingConfig = await prisma.marketingConfig.findUnique({
      where: { companyId },
      select: { campaignMinIntervalDays: true, attributionWindowDays: true },
    });
    const minIntervalDays =
      campaign.minIntervalDays ?? marketingConfig?.campaignMinIntervalDays ?? 7;

    const ineligible = new Set<string>();
    if (minIntervalDays > 0) {
      const cutoff = new Date(Date.now() - minIntervalDays * 86400000);
      const contactIds = audience.map((contact) => contact.id);
      for (let offset = 0; offset < contactIds.length; offset += 2000) {
        const chunk = contactIds.slice(offset, offset + 2000);
        const rows = await prisma.campaignRecipient.findMany({
          where: {
            companyId,
            contactId: { in: chunk },
            campaignId: { not: campaign.id },
            status: {
              in: ["SCHEDULED", "SENDING", "SENT", "DELIVERED", "READ"],
            },
            OR: [
              { sentAt: { gte: cutoff } },
              { sentAt: null, scheduledAt: { gte: cutoff } },
            ],
          },
          select: { contactId: true },
          distinct: ["contactId"],
        });
        for (const row of rows) ineligible.add(row.contactId);
      }
    }

    const eligibleContacts = audience.filter((contact) => !ineligible.has(contact.id));
    const skippedContacts = audience.filter((contact) => ineligible.has(contact.id));
    const slots = buildScheduleSlots(campaign, eligibleContacts.length, new Date());
    if (slots.length < eligibleContacts.length) {
      throw new ApiError(
        422,
        `Não foi possível agendar todos os contatos dentro do período configurado (capacidade para ${slots.length} de ${eligibleContacts.length}). Aumente o limite diário, o período ou reduza a audiência.`,
        "SCHEDULE_CAPACITY",
      );
    }

    const links = trackingUrlsFor(campaign, menuSlug);
    const now = new Date();
    const recipientRows: Array<{
      id: string;
      companyId: string;
      campaignId: string;
      contactId: string;
      status: "SCHEDULED" | "SKIPPED";
      scheduledAt: Date | null;
      lastError: string | null;
      trackingUrl: string | null;
    }> = [];
    eligibleContacts.forEach((contact, index) => {
      recipientRows.push({
        id: randomUUID(),
        companyId,
        campaignId: campaign.id,
        contactId: contact.id,
        status: "SCHEDULED",
        scheduledAt: slots[index],
        lastError: null,
        trackingUrl: buildTrackingUrl(
          getAbsoluteAppBaseUrl(),
          links.path,
          campaign.trackingCode,
          contact.trackingToken,
        ),
      });
    });

    const skippedEvents: Array<{
      id: string;
      companyId: string;
      campaignId: string;
      recipientId: string;
      contactId: string;
      type: "MESSAGE_SKIPPED";
      metadata: Prisma.InputJsonObject;
      occurredAt: Date;
    }> = [];
    for (const contact of skippedContacts) {
      const recipientId = randomUUID();
      recipientRows.push({
        id: recipientId,
        companyId,
        campaignId: campaign.id,
        contactId: contact.id,
        status: "SKIPPED",
        scheduledAt: null,
        lastError: `Intervalo mínimo entre campanhas (${minIntervalDays} dias)`,
        trackingUrl: null,
      });
      skippedEvents.push({
        id: randomUUID(),
        companyId,
        campaignId: campaign.id,
        recipientId,
        contactId: contact.id,
        type: "MESSAGE_SKIPPED",
        metadata: { reason: "frequency_control", minIntervalDays },
        occurredAt: now,
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.campaignRecipient.createMany({
        data: recipientRows,
        skipDuplicates: true,
      });
      if (skippedEvents.length > 0) {
        await tx.campaignEvent.createMany({ data: skippedEvents });
      }
      await tx.marketingCampaign.update({
        where: { id: campaign.id },
        data: {
          status: "ACTIVE",
          launchedAt: now,
          totalAudience: audience.length,
        },
      });
    });

    const updated = await CampaignService.getRaw(companyId, campaignId);
    return toCampaignDTO(updated, menuSlug);
  }

  static async pause(companyId: string, campaignId: string): Promise<CampaignDTO> {
    const campaign = await CampaignService.getRaw(companyId, campaignId);
    if (campaign.status !== "ACTIVE") {
      throw new ApiError(
        409,
        "Somente campanhas ativas podem ser pausadas.",
        "CAMPAIGN_NOT_ACTIVE",
      );
    }
    const updated = await prisma.marketingCampaign.update({
      where: { id: campaign.id },
      data: { status: "PAUSED" },
      include: campaignInclude,
    });
    return toCampaignDTO(updated, await resolveMenuSlug(companyId));
  }

  static async finish(companyId: string, campaignId: string): Promise<CampaignDTO> {
    const campaign = await CampaignService.getRaw(companyId, campaignId);
    if (campaign.status === "FINISHED") {
      return toCampaignDTO(campaign, await resolveMenuSlug(companyId));
    }
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.campaignRecipient.updateMany({
        where: {
          companyId,
          campaignId: campaign.id,
          status: { in: ["PENDING", "SCHEDULED"] },
        },
        data: {
          status: "CANCELED",
          lastError: "Campanha finalizada antes do envio.",
        },
      });
      await tx.marketingCampaign.update({
        where: { id: campaign.id },
        data: { status: "FINISHED", finishedAt: now },
      });
    });
    const updated = await CampaignService.getRaw(companyId, campaignId);
    return toCampaignDTO(updated, await resolveMenuSlug(companyId));
  }

  static async remove(companyId: string, campaignId: string): Promise<void> {
    const campaign = await CampaignService.getRaw(companyId, campaignId);
    if (campaign.status !== "DRAFT") {
      throw new ApiError(
        409,
        "Somente campanhas em rascunho podem ser excluídas.",
        "CAMPAIGN_NOT_DELETABLE",
      );
    }
    await prisma.marketingCampaign.delete({ where: { id: campaign.id } });
  }

  static async getMetrics(
    companyId: string,
    campaignId: string,
    range?: MetricsRange,
  ): Promise<CampaignMetricsDTO> {
    await CampaignService.getRaw(companyId, campaignId);
    return computeCampaignMetrics(companyId, campaignId, range);
  }
}
