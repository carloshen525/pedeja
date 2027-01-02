import { Prisma, type MarketingCampaign } from "@prisma/client";
import { getConfiguredAppUrl } from "@/lib/app-url";
import { getCompanyBlockReason } from "@/lib/company";
import {
  buildTrackingUrl,
  parseDeviceInfo,
  sourceFromReferrer,
} from "@/lib/marketing-utils";
import { prisma } from "@/lib/prisma";
import {
  ContactService,
  findCustomerByPhone,
  upsertWhatsAppContact,
} from "@/services/server/contacts";
import type {
  CampaignEventDTO,
  TrackingAttributionDTO,
} from "@/types/marketing-intelligent";
import { toCampaignEventDTO } from "@/services/server/campaign-analytics";

export interface TrackingRequestMeta {
  userAgent?: string | null;
  referrer?: string | null;
  url?: string | null;
  source?: string | null;
}

function baseUrl(): string {
  return (
    getConfiguredAppUrl() ||
    `http://localhost:${process.env.PORT || "3000"}`
  );
}

function metaFromRequest(meta: TrackingRequestMeta): {
  device: string;
  source: string;
  referrer: string | null;
  details: Record<string, unknown>;
} {
  const parsed = parseDeviceInfo(meta.userAgent);
  return {
    device: `${parsed.device}${parsed.os ? ` · ${parsed.os}` : ""}${parsed.browser ? ` · ${parsed.browser}` : ""}`,
    source: meta.source?.trim() || sourceFromReferrer(meta.referrer),
    referrer: meta.referrer?.trim() || null,
    details: parsed as unknown as Record<string, unknown>,
  };
}

async function resolveActiveMenuBySlug(slug: string) {
  const menu = await prisma.menuConfig.findUnique({
    where: { slug: slug.trim().toLowerCase() },
    include: {
      company: {
        select: {
          id: true,
          name: true,
          status: true,
          subscriptionStatus: true,
          subscriptionEndDate: true,
        },
      },
    },
  });
  if (!menu || !menu.active) return null;
  if (
    getCompanyBlockReason({
      status: menu.company.status,
      subscriptionStatus: menu.company.subscriptionStatus,
      subscriptionEndDate: menu.company.subscriptionEndDate,
    })
  ) {
    return null;
  }
  return menu;
}

async function resolveCampaignForContact(
  companyId: string,
  campaignCode: string,
  cid?: string | null,
) {
  const campaign = await prisma.marketingCampaign.findFirst({
    where: { companyId, trackingCode: campaignCode.trim().toLowerCase() },
  });
  if (!campaign || campaign.status === "DRAFT") return null;
  let contact = null;
  let recipientId: string | null = null;
  if (cid) {
    contact = await prisma.whatsAppContact.findFirst({
      where: { companyId, trackingToken: cid.trim() },
    });
    if (contact) {
      const recipient = await prisma.campaignRecipient.findUnique({
        where: {
          campaignId_contactId: { campaignId: campaign.id, contactId: contact.id },
        },
        select: { id: true },
      });
      recipientId = recipient?.id ?? null;
    }
  }
  return { campaign, contact, recipientId };
}

export async function recordShortLinkClick(
  campaignCode: string,
  cid: string | null,
  meta: TrackingRequestMeta,
): Promise<{ redirectUrl: string; campaignId: string } | null> {
  const code = campaignCode.trim().toLowerCase();
  let campaign: MarketingCampaign | null = null;

  if (cid) {
    const contact = await prisma.whatsAppContact.findUnique({
      where: { trackingToken: cid.trim() },
      select: { companyId: true },
    });
    if (contact) {
      campaign = await prisma.marketingCampaign.findFirst({
        where: { companyId: contact.companyId, trackingCode: code },
      });
    }
  }
  if (!campaign) {
    const candidates = await prisma.marketingCampaign.findMany({
      where: { trackingCode: code },
      take: 2,
    });
    if (candidates.length === 1) campaign = candidates[0];
  }
  if (!campaign) return null;

  const menu = await prisma.menuConfig.findUnique({
    where: { companyId: campaign.companyId },
    select: { slug: true, active: true },
  });
  if (!menu || !menu.active) return null;

  const resolved = await resolveCampaignForContact(campaign.companyId, code, cid);
  if (!resolved) return null;
  const info = metaFromRequest(meta);
  const path = campaign.linkPath?.startsWith("/")
    ? campaign.linkPath
    : `/cardapio/${menu.slug}`;

  await prisma.campaignEvent.create({
    data: {
      companyId: campaign.companyId,
      campaignId: campaign.id,
      recipientId: resolved.recipientId,
      contactId: resolved.contact?.id ?? null,
      type: "LINK_CLICK",
      source: info.source,
      device: info.device,
      referrer: info.referrer,
      url: meta.url ?? null,
      metadata: {
        via: "short_link",
        trackingCode: code,
        ...(info.details as Prisma.InputJsonObject),
      } satisfies Prisma.InputJsonObject,
    },
  });

  const url = new URL(
    buildTrackingUrl(baseUrl(), path, campaign.trackingCode, resolved.contact?.trackingToken ?? null),
  );
  url.searchParams.set("src", "r");
  return {
    redirectUrl: `/cardapio/${menu.slug}${url.search}`,
    campaignId: campaign.id,
  };
}

export async function recordMenuEntry(input: {
  slug: string;
  campaignCode?: string | null;
  cid?: string | null;
  via?: string | null;
  meta: TrackingRequestMeta;
}): Promise<{
  attribution: TrackingAttributionDTO | null;
  campaignId: string | null;
  contactId: string | null;
}> {
  const campaignCode = input.campaignCode?.trim().toLowerCase();
  if (!campaignCode) {
    return { attribution: null, campaignId: null, contactId: null };
  }
  const menu = await resolveActiveMenuBySlug(input.slug);
  if (!menu) return { attribution: null, campaignId: null, contactId: null };

  const resolved = await resolveCampaignForContact(menu.companyId, campaignCode, input.cid);
  if (!resolved) return { attribution: null, campaignId: null, contactId: null };

  const info = metaFromRequest(input.meta);
  const now = new Date();
  const shared = {
    companyId: menu.companyId,
    campaignId: resolved.campaign.id,
    recipientId: resolved.recipientId,
    contactId: resolved.contact?.id ?? null,
    source: info.source,
    device: info.device,
    referrer: info.referrer,
    url: input.meta.url ?? null,
    occurredAt: now,
  } satisfies Omit<Prisma.CampaignEventUncheckedCreateInput, "type" | "metadata">;

  if (input.via !== "r") {
    await prisma.campaignEvent.create({
      data: {
        ...shared,
        type: "LINK_CLICK",
        metadata: {
          via: "menu_link",
          trackingCode: resolved.campaign.trackingCode,
          ...(info.details as Prisma.InputJsonObject),
        } satisfies Prisma.InputJsonObject,
      },
    });
  }
  await prisma.campaignEvent.create({
    data: {
      ...shared,
      type: "MENU_OPEN",
      metadata: {
        via: input.via ?? "menu_link",
        ...(info.details as Prisma.InputJsonObject),
      } satisfies Prisma.InputJsonObject,
    },
  });

  return {
    attribution: {
      campaignCode: resolved.campaign.trackingCode,
      campaignName: resolved.campaign.name,
      cid: resolved.contact?.trackingToken ?? null,
      contactName: resolved.contact?.name ?? resolved.contact?.pushName ?? null,
    },
    campaignId: resolved.campaign.id,
    contactId: resolved.contact?.id ?? null,
  };
}

export async function recordTrackingEvent(input: {
  slug: string;
  event: "menu_open" | "product_view" | "menu_engagement" | "whatsapp_click";
  campaignCode: string;
  cid?: string | null;
  productId?: string;
  productName?: string;
  category?: string;
  value?: number;
  durationSeconds?: number;
  source?: string;
  sessionId?: string;
  meta: TrackingRequestMeta;
}): Promise<{ recorded: boolean }> {
  const menu = await resolveActiveMenuBySlug(input.slug);
  if (!menu) return { recorded: false };
  const resolved = await resolveCampaignForContact(
    menu.companyId,
    input.campaignCode,
    input.cid,
  );
  if (!resolved) return { recorded: false };

  const info = metaFromRequest(input.meta);
  const typeMap = {
    menu_open: "MENU_OPEN",
    product_view: "PRODUCT_VIEW",
    menu_engagement: "MENU_ENGAGEMENT",
    whatsapp_click: "WHATSAPP_CLICK",
  } as const;
  const type = typeMap[input.event];

  const metadata: Record<string, unknown> = {
    ...(info.details as Record<string, unknown>),
  };
  if (input.sessionId) metadata.sessionId = input.sessionId;
  if (input.productId) metadata.productId = input.productId;
  if (input.productName) metadata.productName = input.productName;
  if (input.category) metadata.category = input.category;
  if (input.durationSeconds !== undefined) metadata.durationSeconds = input.durationSeconds;
  if (input.source) metadata.origin = input.source;

  await prisma.campaignEvent.create({
    data: {
      companyId: menu.companyId,
      campaignId: resolved.campaign.id,
      recipientId: resolved.recipientId,
      contactId: resolved.contact?.id ?? null,
      type,
      source: input.source?.trim() || info.source,
      device: info.device,
      referrer: info.referrer,
      url: input.meta.url ?? null,
      value: input.value !== undefined ? new Prisma.Decimal(input.value) : null,
      metadata: metadata as Prisma.InputJsonValue,
    },
  });

  return { recorded: true };
}

async function resolveContactForOrder(
  companyId: string,
  order: {
    id: string;
    customerId: string | null;
    customerName: string | null;
    campaignContactId: string | null;
  },
) {
  if (order.campaignContactId) {
    const contact = await prisma.whatsAppContact.findFirst({
      where: { id: order.campaignContactId, companyId },
    });
    if (contact) return contact;
  }

  if (order.customerId) {
    const byCustomer = await prisma.whatsAppContact.findFirst({
      where: { companyId, customerId: order.customerId },
    });
    if (byCustomer) return byCustomer;
    const ensured = await ContactService.ensureContactForOrderCustomer(
      companyId,
      order.customerId,
    );
    if (ensured) return ensured;
  }

  if (order.customerName?.trim()) {
    const customer = await prisma.customer.findFirst({
      where: {
        companyId,
        name: { equals: order.customerName.trim(), mode: "insensitive" },
      },
      select: { id: true, companyId: true, name: true, phone: true },
    });
    if (customer) {
      if (!order.customerId) {
        await prisma.order.update({
          where: { id: order.id },
          data: { customerId: customer.id },
        });
      }
      const byCustomer = await prisma.whatsAppContact.findFirst({
        where: { companyId, customerId: customer.id },
      });
      if (byCustomer) return byCustomer;
      const ensured = await ContactService.ensureContactForOrderCustomer(
        companyId,
        customer.id,
      );
      if (ensured) return ensured;
    }
    const name = order.customerName.trim();
    const byName = await prisma.whatsAppContact.findFirst({
      where: {
        companyId,
        isGroup: false,
        OR: [
          { name: { equals: name, mode: "insensitive" } },
          { pushName: { equals: name, mode: "insensitive" } },
        ],
      },
      orderBy: [{ totalOrders: "desc" }, { updatedAt: "desc" }],
    });
    if (byName) return byName;
  }

  return null;
}

export async function attributeOrderToCampaign(
  orderId: string,
  companyId: string,
): Promise<{
  campaignId: string | null;
  contactId: string | null;
  attributed: boolean;
}> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, companyId },
    select: {
      id: true,
      companyId: true,
      customerId: true,
      customerName: true,
      campaignId: true,
      campaignContactId: true,
      status: true,
      total: true,
      closedAt: true,
      createdAt: true,
    },
  });
  if (!order) return { campaignId: null, contactId: null, attributed: false };

  const contact = await resolveContactForOrder(companyId, order);
  if (!contact) {
    return { campaignId: order.campaignId, contactId: null, attributed: false };
  }

  const closedAt = order.closedAt ?? new Date();
  const config = await prisma.marketingConfig.findUnique({
    where: { companyId },
    select: { attributionWindowDays: true },
  });
  const windowDays = config?.attributionWindowDays ?? 7;
  const cutoff = new Date(closedAt.getTime() - windowDays * 86400000);

  let campaignId = order.campaignId;
  let recipientId: string | null = null;

  if (!campaignId) {
    const interaction = await prisma.campaignEvent.findFirst({
      where: {
        companyId,
        contactId: contact.id,
        occurredAt: { gte: cutoff, lte: closedAt },
        type: {
          in: ["LINK_CLICK", "MENU_OPEN", "PRODUCT_VIEW", "WHATSAPP_CLICK", "REPLY_RECEIVED"],
        },
        campaign: { status: { not: "DRAFT" } },
      },
      orderBy: { occurredAt: "desc" },
      select: { campaignId: true, recipientId: true },
    });
    if (interaction) {
      campaignId = interaction.campaignId;
      recipientId = interaction.recipientId;
    }
  }

  if (campaignId && !recipientId) {
    const recipient = await prisma.campaignRecipient.findUnique({
      where: { campaignId_contactId: { campaignId, contactId: contact.id } },
      select: { id: true },
    });
    recipientId = recipient?.id ?? null;
  }

  const wasInactive =
    contact.lastOrderAt !== null &&
    closedAt.getTime() - contact.lastOrderAt.getTime() > 30 * 86400000;
  const daysSinceLastOrder = contact.lastOrderAt
    ? Math.floor((closedAt.getTime() - contact.lastOrderAt.getTime()) / 86400000)
    : null;

  if (campaignId) {
    await prisma.order.update({
      where: { id: order.id },
      data: {
        campaignId,
        campaignContactId: contact.id,
      },
    });
    const existingEvent = await prisma.campaignEvent.findFirst({
      where: { companyId, orderId: order.id, type: "ORDER_PLACED" },
      select: { id: true },
    });
    if (!existingEvent) {
      await prisma.campaignEvent.create({
        data: {
          companyId,
          campaignId,
          recipientId,
          contactId: contact.id,
          type: "ORDER_PLACED",
          source: "pedido",
          value: order.total,
          orderId: order.id,
          occurredAt: closedAt,
          metadata: {
            reactivated: wasInactive,
            previousLastOrderAt: contact.lastOrderAt
              ? contact.lastOrderAt.toISOString()
              : null,
            daysSinceLastOrder,
            total: Number(order.total),
            customerName: order.customerName,
          } satisfies Prisma.InputJsonObject,
        },
      });
    }
  } else {
    await prisma.order.update({
      where: { id: order.id },
      data: { campaignContactId: contact.id },
    });
  }

  await ContactService.refreshContactOrderStats(companyId, contact.id);
  return {
    campaignId,
    contactId: contact.id,
    attributed: Boolean(campaignId),
  };
}

export async function getContactCampaignEvents(
  companyId: string,
  contactId: string,
  limit = 50,
): Promise<CampaignEventDTO[]> {
  const events = await prisma.campaignEvent.findMany({
    where: { companyId, contactId },
    include: { campaign: { select: { name: true } }, contact: { select: { name: true } } },
    orderBy: { occurredAt: "desc" },
    take: limit,
  });
  return events.map(toCampaignEventDTO);
}

export { findCustomerByPhone, upsertWhatsAppContact };
