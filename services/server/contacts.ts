import { Prisma, type WhatsAppContact } from "@prisma/client";
import { ApiError } from "@/lib/http";
import {
  normalizePhone,
  parseDeviceInfo,
  SEGMENT_DEFAULTS,
} from "@/lib/marketing-utils";
import { prisma } from "@/lib/prisma";
import type { ContactSourceFilter } from "@/lib/marketing-validations";
import type {
  CampaignEventDTO,
  CampaignSegmentValue,
  ContactDTO,
  ContactDetailResponse,
  ContactsListResponse,
  ContactsSummaryDTO,
  PaginationDTO,
  WhatsAppMessageDTO,
} from "@/types/marketing-intelligent";

function money(value: Prisma.Decimal | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  return Math.round(Number(value) * 100) / 100;
}

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export function toContactDTO(contact: WhatsAppContact): ContactDTO {
  return {
    id: contact.id,
    name: contact.name,
    pushName: contact.pushName,
    phone: contact.phone,
    profilePictureUrl: contact.profilePictureUrl,
    isSaved: contact.isSaved,
    isGroup: contact.isGroup,
    fromWhatsApp: contact.fromWhatsApp,
    hasConversation: contact.hasConversation,
    isCustomer: Boolean(contact.customerId),
    hasOrders: contact.totalOrders > 0,
    totalOrders: contact.totalOrders,
    totalSpent: money(contact.totalSpent),
    lastOrderAt: iso(contact.lastOrderAt),
    lastOrderValue: contact.lastOrderValue === null ? null : money(contact.lastOrderValue),
    lastMessageAt: iso(contact.lastMessageAt),
    lastMessagePreview: contact.lastMessagePreview,
    lastMessageFromMe: contact.lastMessageFromMe,
    trackingToken: contact.trackingToken,
    customerId: contact.customerId,
    createdAt: contact.createdAt.toISOString(),
    updatedAt: contact.updatedAt.toISOString(),
  };
}

export async function findCustomerByPhone(companyId: string, phone: string) {
  const digits = normalizePhone(phone);
  if (digits.length < 8) return null;
  const exact = await prisma.customer.findFirst({
    where: { companyId, phone: digits },
    select: { id: true, name: true, phone: true },
  });
  if (exact) return exact;
  const candidates = await prisma.customer.findMany({
    where: { companyId, phone: { not: null } },
    select: { id: true, name: true, phone: true },
    take: 2000,
  });
  return (
    candidates.find((candidate) => normalizePhone(candidate.phone) === digits) ??
    null
  );
}

export interface UpsertContactInput {
  phone: string;
  remoteJid?: string | null;
  name?: string | null;
  pushName?: string | null;
  profilePictureUrl?: string | null;
  isSaved?: boolean;
  isGroup?: boolean;
  fromWhatsApp?: boolean;
  hasConversation?: boolean;
  instanceId?: string | null;
  lastMessageAt?: Date | null;
  lastMessagePreview?: string | null;
  lastMessageFromMe?: boolean | null;
  customerId?: string | null;
}

export async function upsertWhatsAppContact(
  companyId: string,
  input: UpsertContactInput,
): Promise<WhatsAppContact> {
  const phone = normalizePhone(input.phone);
  if (phone.length < 6) {
    throw new ApiError(422, "Telefone do contato inválido.", "INVALID_PHONE");
  }
  const remoteJid = input.remoteJid?.trim() || `${phone}@s.whatsapp.net`;
  const existing = await prisma.whatsAppContact.findUnique({
    where: { companyId_phone: { companyId, phone } },
  });

  let customerId = input.customerId ?? existing?.customerId ?? null;
  if (!customerId) {
    const customer = await findCustomerByPhone(companyId, phone);
    if (customer) customerId = customer.id;
  }

  if (existing) {
    const data: Prisma.WhatsAppContactUpdateInput = {
      remoteJid,
    };
    if (input.name && input.name.trim()) data.name = input.name.trim().slice(0, 160);
    if (input.pushName && input.pushName.trim()) {
      data.pushName = input.pushName.trim().slice(0, 160);
      if (!existing.name && !input.name) data.name = input.pushName.trim().slice(0, 160);
    }
    if (input.profilePictureUrl) data.profilePictureUrl = input.profilePictureUrl;
    if (input.isSaved !== undefined) data.isSaved = input.isSaved;
    if (input.isGroup !== undefined) data.isGroup = input.isGroup;
    if (input.fromWhatsApp !== undefined) data.fromWhatsApp = input.fromWhatsApp;
    if (input.hasConversation !== undefined) data.hasConversation = input.hasConversation;
    if (input.instanceId !== undefined) {
      data.instance = input.instanceId
        ? { connect: { id: input.instanceId } }
        : { disconnect: true };
    }
    if (
      input.lastMessageAt &&
      (!existing.lastMessageAt || input.lastMessageAt >= existing.lastMessageAt)
    ) {
      data.lastMessageAt = input.lastMessageAt;
      if (input.lastMessagePreview !== undefined) {
        data.lastMessagePreview = input.lastMessagePreview?.slice(0, 500) ?? null;
      }
      if (input.lastMessageFromMe !== undefined) {
        data.lastMessageFromMe = input.lastMessageFromMe;
      }
    }
    if (customerId && !existing.customerId) {
      data.customer = { connect: { id: customerId } };
    }
    return prisma.whatsAppContact.update({
      where: { id: existing.id },
      data,
    });
  }

  return prisma.whatsAppContact.create({
    data: {
      companyId,
      phone,
      remoteJid,
      name: input.name?.trim().slice(0, 160) || input.pushName?.trim().slice(0, 160) || null,
      pushName: input.pushName?.trim().slice(0, 160) || null,
      profilePictureUrl: input.profilePictureUrl ?? null,
      isSaved: input.isSaved ?? false,
      isGroup: input.isGroup ?? false,
      fromWhatsApp: input.fromWhatsApp ?? true,
      hasConversation: input.hasConversation ?? false,
      instanceId: input.instanceId ?? null,
      lastMessageAt: input.lastMessageAt ?? null,
      lastMessagePreview: input.lastMessagePreview?.slice(0, 500) ?? null,
      lastMessageFromMe: input.lastMessageFromMe ?? null,
      customerId,
    },
  });
}

export async function linkOrCreateContactForCustomer(
  customer: { id: string; companyId: string; name: string; phone: string | null },
): Promise<WhatsAppContact | null> {
  const phone = normalizePhone(customer.phone);
  if (phone.length < 6) return null;
  return upsertWhatsAppContact(customer.companyId, {
    phone,
    remoteJid: `${phone}@s.whatsapp.net`,
    name: customer.name,
    isSaved: true,
    fromWhatsApp: false,
    customerId: customer.id,
  });
}

export class ContactService {
  static toDTO(contact: WhatsAppContact): ContactDTO {
    return toContactDTO(contact);
  }

  static async ensureContactForOrderCustomer(
    companyId: string,
    customerId: string,
  ): Promise<WhatsAppContact | null> {
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, companyId },
      select: { id: true, companyId: true, name: true, phone: true },
    });
    if (!customer) return null;
    return linkOrCreateContactForCustomer(customer);
  }

  static async syncLocalBase(companyId: string): Promise<{
    customersSynced: number;
    contactsUpdated: number;
  }> {
    const customers = await prisma.customer.findMany({
      where: { companyId },
      select: { id: true, name: true, phone: true },
    });

    let customersSynced = 0;
    for (const customer of customers) {
      if (!normalizePhone(customer.phone)) continue;
      const contact = await linkOrCreateContactForCustomer({
        id: customer.id,
        companyId,
        name: customer.name,
        phone: customer.phone,
      });
      if (contact) customersSynced += 1;
    }

    const closedOrders = await prisma.order.findMany({
      where: { companyId, status: "CLOSED" },
      select: {
        customerId: true,
        customerName: true,
        total: true,
        closedAt: true,
        createdAt: true,
      },
      orderBy: { closedAt: "desc" },
    });

    interface OrderStats {
      count: number;
      total: Prisma.Decimal;
      lastAt: Date;
      lastValue: Prisma.Decimal;
    }
    const byCustomer = new Map<string, OrderStats>();
    const byName = new Map<string, OrderStats>();

    const accumulate = (map: Map<string, OrderStats>, key: string, order: (typeof closedOrders)[number]) => {
      const at = order.closedAt ?? order.createdAt;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          count: 1,
          total: order.total,
          lastAt: at,
          lastValue: order.total,
        });
      } else {
        existing.count += 1;
        existing.total = existing.total.add(order.total);
        if (at > existing.lastAt) {
          existing.lastAt = at;
          existing.lastValue = order.total;
        }
      }
    };

    for (const order of closedOrders) {
      if (order.customerId) accumulate(byCustomer, order.customerId, order);
      const nameKey = order.customerName?.trim().toLowerCase();
      if (nameKey) accumulate(byName, nameKey, order);
    }

    const contacts = await prisma.whatsAppContact.findMany({
      where: { companyId, isGroup: false },
    });

    let contactsUpdated = 0;
    for (const contact of contacts) {
      let stats: OrderStats | undefined;
      if (contact.customerId) stats = byCustomer.get(contact.customerId);
      if (!stats) {
        const nameKey = (contact.name ?? contact.pushName ?? "").trim().toLowerCase();
        if (nameKey) stats = byName.get(nameKey);
      }
      const next = {
        totalOrders: stats?.count ?? 0,
        totalSpent: stats?.total ?? new Prisma.Decimal(0),
        lastOrderAt: stats?.lastAt ?? null,
        lastOrderValue: stats?.lastValue ?? null,
      };
      const changed =
        contact.totalOrders !== next.totalOrders ||
        !contact.totalSpent.equals(next.totalSpent) ||
        (contact.lastOrderAt?.getTime() ?? 0) !== (next.lastOrderAt?.getTime() ?? 0) ||
        (contact.lastOrderValue === null
          ? next.lastOrderValue !== null
          : next.lastOrderValue === null ||
            !contact.lastOrderValue.equals(next.lastOrderValue));
      if (changed) {
        await prisma.whatsAppContact.update({
          where: { id: contact.id },
          data: next,
        });
        contactsUpdated += 1;
      }
    }

    return { customersSynced, contactsUpdated };
  }

  static async refreshContactOrderStats(
    companyId: string,
    contactId: string,
  ): Promise<WhatsAppContact | null> {
    const contact = await prisma.whatsAppContact.findFirst({
      where: { id: contactId, companyId },
    });
    if (!contact) return null;

    let orders: Array<{ total: Prisma.Decimal; closedAt: Date | null; createdAt: Date }> = [];
    if (contact.customerId) {
      orders = await prisma.order.findMany({
        where: { companyId, customerId: contact.customerId, status: "CLOSED" },
        select: { total: true, closedAt: true, createdAt: true },
        orderBy: { closedAt: "desc" },
      });
    }
    const name = (contact.name ?? contact.pushName ?? "").trim();
    if (orders.length === 0 && name) {
      orders = await prisma.order.findMany({
        where: {
          companyId,
          status: "CLOSED",
          customerId: null,
          customerName: { equals: name, mode: "insensitive" },
        },
        select: { total: true, closedAt: true, createdAt: true },
        orderBy: { closedAt: "desc" },
      });
    }

    const count = orders.length;
    const total = orders.reduce(
      (sum, order) => sum.add(order.total),
      new Prisma.Decimal(0),
    );
    const latest = orders[0];
    return prisma.whatsAppContact.update({
      where: { id: contact.id },
      data: {
        totalOrders: count,
        totalSpent: total,
        lastOrderAt: latest ? latest.closedAt ?? latest.createdAt : null,
        lastOrderValue: latest ? latest.total : null,
      },
    });
  }

  static async getSummary(companyId: string): Promise<ContactsSummaryDTO> {
    const base = { companyId, isGroup: false };
    const [total, saved, unsaved, conversations, customers, withOrders] =
      await Promise.all([
        prisma.whatsAppContact.count({ where: base }),
        prisma.whatsAppContact.count({ where: { ...base, isSaved: true } }),
        prisma.whatsAppContact.count({
          where: { ...base, fromWhatsApp: true, isSaved: false },
        }),
        prisma.whatsAppContact.count({ where: { ...base, hasConversation: true } }),
        prisma.whatsAppContact.count({
          where: { ...base, customerId: { not: null } },
        }),
        prisma.whatsAppContact.count({ where: { ...base, totalOrders: { gt: 0 } } }),
      ]);
    return { total, saved, unsaved, conversations, customers, withOrders };
  }

  static async list(
    companyId: string,
    params: {
      page: number;
      pageSize: number;
      search?: string;
      source?: ContactSourceFilter;
    },
  ): Promise<ContactsListResponse> {
    const where: Prisma.WhatsAppContactWhereInput = {
      companyId,
      isGroup: false,
    };
    switch (params.source ?? "all") {
      case "whatsapp":
        where.fromWhatsApp = true;
        break;
      case "saved":
        where.isSaved = true;
        break;
      case "unsaved":
        where.fromWhatsApp = true;
        where.isSaved = false;
        break;
      case "conversation":
        where.hasConversation = true;
        break;
      case "customers":
        where.customerId = { not: null };
        break;
      case "orders":
        where.totalOrders = { gt: 0 };
        break;
      default:
        break;
    }
    if (params.search) {
      const search = params.search;
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { pushName: { contains: search, mode: "insensitive" } },
        { phone: { contains: search.replace(/\D/g, "") || search } },
      ];
    }

    const [total, items, summary] = await Promise.all([
      prisma.whatsAppContact.count({ where }),
      prisma.whatsAppContact.findMany({
        where,
        orderBy: [
          { lastOrderAt: "desc" },
          { lastMessageAt: "desc" },
          { createdAt: "desc" },
        ],
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      ContactService.getSummary(companyId),
    ]);

    const pagination: PaginationDTO = {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.pageSize)),
    };
    return { items: items.map(toContactDTO), pagination, summary };
  }

  static async getDetail(
    companyId: string,
    contactId: string,
  ): Promise<ContactDetailResponse> {
    const contact = await prisma.whatsAppContact.findFirst({
      where: { id: contactId, companyId },
    });
    if (!contact) {
      throw new ApiError(404, "Contato não encontrado.", "CONTACT_NOT_FOUND");
    }
    const [messages, events] = await Promise.all([
      prisma.whatsAppMessage.findMany({
        where: { companyId, contactId },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.campaignEvent.findMany({
        where: { companyId, contactId },
        include: { campaign: { select: { name: true } } },
        orderBy: { occurredAt: "desc" },
        take: 100,
      }),
    ]);

    const messageDtos: WhatsAppMessageDTO[] = messages.map((message) => ({
      id: message.id,
      direction: message.direction,
      fromMe: message.fromMe,
      messageType: message.messageType,
      content: message.content,
      status: message.status,
      evolutionMessageId: message.evolutionMessageId,
      sentAt: iso(message.sentAt),
      deliveredAt: iso(message.deliveredAt),
      readAt: iso(message.readAt),
      campaignId: message.campaignId,
      createdAt: message.createdAt.toISOString(),
    }));

    const eventDtos: CampaignEventDTO[] = events.map((event) => ({
      id: event.id,
      campaignId: event.campaignId,
      campaignName: event.campaign.name,
      type: event.type,
      source: event.source,
      device: event.device,
      referrer: event.referrer,
      url: event.url,
      value: event.value === null ? null : money(event.value),
      orderId: event.orderId,
      metadata:
        event.metadata && typeof event.metadata === "object" && !Array.isArray(event.metadata)
          ? (event.metadata as Record<string, unknown>)
          : null,
      contactId: event.contactId,
      occurredAt: event.occurredAt.toISOString(),
    }));

    return { contact: toContactDTO(contact), messages: messageDtos, events: eventDtos };
  }

  static buildSegmentWhere(
    companyId: string,
    segment: CampaignSegmentValue,
    inactiveDays?: number | null,
    rules?: Record<string, unknown> | null,
  ): Prisma.WhatsAppContactWhereInput {
    const defaults = SEGMENT_DEFAULTS[segment];
    const base: Prisma.WhatsAppContactWhereInput = {
      companyId,
      isGroup: false,
      phone: { not: "" },
    };
    const days = inactiveDays && inactiveDays > 0 ? inactiveDays : defaults.inactiveDays;
    const cutoff = new Date(Date.now() - days * 86400000);
    const ruleNumber = (key: string, fallback: number): number => {
      const raw = rules?.[key];
      const value = typeof raw === "number" ? raw : Number(raw);
      return Number.isFinite(value) && value > 0 ? value : fallback;
    };

    switch (segment) {
      case "INACTIVE":
        return { ...base, lastOrderAt: { not: null, lt: cutoff } };
      case "NO_PURCHASE_DAYS":
        return {
          ...base,
          OR: [{ lastOrderAt: null }, { lastOrderAt: { lt: cutoff } }],
        };
      case "FREQUENT":
        return { ...base, totalOrders: { gte: ruleNumber("minOrders", defaults.minOrders) } };
      case "VIP":
        return {
          ...base,
          totalSpent: { gte: ruleNumber("minSpent", defaults.minSpent) },
        };
      case "NEW": {
        const newDays = ruleNumber("newDays", defaults.newDays);
        return {
          ...base,
          createdAt: { gte: new Date(Date.now() - newDays * 86400000) },
        };
      }
      default:
        return base;
    }
  }

  static async getAudience(
    companyId: string,
    segment: CampaignSegmentValue,
    inactiveDays?: number | null,
    rules?: Record<string, unknown> | null,
  ): Promise<WhatsAppContact[]> {
    const where = ContactService.buildSegmentWhere(
      companyId,
      segment,
      inactiveDays,
      rules,
    );
    return prisma.whatsAppContact.findMany({
      where,
      orderBy: [{ lastOrderAt: "desc" }, { createdAt: "desc" }],
      take: 20000,
    });
  }
}

export function describeContactActivity(contact: WhatsAppContact): string {
  const parts: string[] = [];
  if (contact.customerId) parts.push("Cliente cadastrado");
  if (contact.totalOrders > 0) parts.push(`${contact.totalOrders} pedido(s)`);
  if (contact.hasConversation) parts.push("Conversa no WhatsApp");
  if (contact.isSaved) parts.push("Contato salvo");
  return parts.join(" · ") || "Contato do WhatsApp";
}

export { parseDeviceInfo };
