import { randomBytes } from "node:crypto";
import {
  Prisma,
  type CampaignEventType,
  type WhatsAppContact,
  type WhatsAppInstance,
  type WhatsAppMessage,
  type WhatsAppMessageStatus,
} from "@prisma/client";
import { ApiError } from "@/lib/http";
import {
  phoneFromJid,
  getMarketingTimezone,
  dateKeyFromDbDate,
} from "@/lib/marketing-utils";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/secret-crypto";
import { slugify } from "@/lib/slug";
import {
  EvolutionService,
  extractEvolutionPhone,
  extractEvolutionQrCode,
  extractEvolutionState,
} from "@/services/server/evolution";
import {
  ContactService,
  upsertWhatsAppContact,
} from "@/services/server/contacts";
import type {
  CreateWhatsAppInstanceInput,
  UpdateWhatsAppInstanceInput,
  WhatsAppInstanceDTO,
} from "@/types/marketing-intelligent";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

export function toWhatsAppInstanceDTO(instance: WhatsAppInstance): WhatsAppInstanceDTO {
  return {
    id: instance.id,
    name: instance.name,
    instanceName: instance.instanceName,
    status: instance.status,
    qrCode: instance.qrCode,
    phoneNumber: instance.phoneNumber,
    isDefault: instance.isDefault,
    serverUrlConfigured: Boolean(instance.serverUrl || process.env.EVOLUTION_API_URL),
    apiKeySet: Boolean(instance.apiKey || process.env.EVOLUTION_API_KEY),
    lastSyncAt: instance.lastSyncAt ? instance.lastSyncAt.toISOString() : null,
    lastConnectedAt: instance.lastConnectedAt
      ? instance.lastConnectedAt.toISOString()
      : null,
    lastError: instance.lastError,
    createdAt: instance.createdAt.toISOString(),
    updatedAt: instance.updatedAt.toISOString(),
  };
}

function parseMessageTimestamp(value: unknown): Date {
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value < 1e12 ? value * 1000 : value);
  }
  if (typeof value === "string" && value.trim()) {
    const numeric = Number(value);
    if (Number.isFinite(numeric)) {
      return new Date(numeric < 1e12 ? numeric * 1000 : numeric);
    }
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  if (value && typeof value === "object") {
    const record = asRecord(value);
    if (typeof record.low === "number" && typeof record.high === "number") {
      const millis = record.high * 4294967296 + record.low;
      return new Date(millis < 1e12 ? millis * 1000 : millis);
    }
  }
  return new Date();
}

export function extractMessageText(raw: unknown): string {
  const record = asRecord(raw);
  const message = asRecord(record.message);
  const candidates: unknown[] = [
    message.conversation,
    asRecord(message.extendedTextMessage).text,
    asRecord(message.imageMessage).caption,
    asRecord(message.videoMessage).caption,
    asRecord(message.documentMessage).caption,
    asRecord(message.documentWithCaptionMessage).message,
    asRecord(asRecord(message.documentWithCaptionMessage).message).caption,
    asRecord(message.buttonsResponseMessage).selectedDisplayText,
    asRecord(message.listResponseMessage).title,
    asRecord(message.templateButtonReplyMessage).selectedDisplayText,
    record.body,
    record.text,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  const messageType = str(record.messageType);
  if (messageType && messageType !== "conversation" && messageType !== "extendedTextMessage") {
    return `[${messageType}]`;
  }
  return "";
}

export function mapEvolutionMessageStatus(value: unknown): WhatsAppMessageStatus | null {
  const raw = value;
  if (typeof raw === "number" || (typeof raw === "string" && /^\d+$/.test(raw))) {
    const numeric = Number(raw);
    if (numeric <= 1) return "PENDING";
    if (numeric === 2) return "SENT";
    if (numeric === 3) return "DELIVERED";
    if (numeric >= 4) return "READ";
  }
  const normalized = String(raw ?? "").toUpperCase();
  if (normalized === "PENDING" || normalized === "ERROR" || normalized === "FAILED") {
    return normalized === "PENDING" ? "PENDING" : "FAILED";
  }
  if (normalized === "SERVER_ACK" || normalized === "SENT") return "SENT";
  if (normalized === "DELIVERY_ACK" || normalized === "DELIVERED") return "DELIVERED";
  if (normalized === "READ" || normalized === "PLAYED") return "READ";
  if (normalized === "RECEIVED") return "RECEIVED";
  return null;
}

const STATUS_RANK: Record<string, number> = {
  PENDING: 0,
  SCHEDULED: 0,
  SENDING: 1,
  SENT: 2,
  DELIVERED: 3,
  READ: 4,
  RECEIVED: 2,
  FAILED: 9,
  SKIPPED: 9,
  CANCELED: 9,
};

function higherStatus(
  current: string,
  next: "DELIVERED" | "READ",
): "DELIVERED" | "READ" {
  const currentRank = STATUS_RANK[current] ?? 0;
  const nextRank = STATUS_RANK[next] ?? 0;
  return nextRank > currentRank ? next : (current as "DELIVERED" | "READ");
}

async function ensureCampaignEventOnce(input: {
  companyId: string;
  campaignId: string;
  recipientId?: string | null;
  contactId?: string | null;
  type: CampaignEventType;
  source?: string | null;
  metadata?: Prisma.InputJsonValue;
}): Promise<void> {
  const existing = await prisma.campaignEvent.findFirst({
    where: {
      companyId: input.companyId,
      campaignId: input.campaignId,
      recipientId: input.recipientId ?? null,
      type: input.type,
    },
    select: { id: true },
  });
  if (existing) return;
  await prisma.campaignEvent.create({
    data: {
      companyId: input.companyId,
      campaignId: input.campaignId,
      recipientId: input.recipientId ?? null,
      contactId: input.contactId ?? null,
      type: input.type,
      source: input.source ?? null,
      metadata: input.metadata,
    },
  });
}

export class WhatsAppService {
  static toDTO(instance: WhatsAppInstance): WhatsAppInstanceDTO {
    return toWhatsAppInstanceDTO(instance);
  }

  static async list(companyId: string): Promise<WhatsAppInstanceDTO[]> {
    const instances = await prisma.whatsAppInstance.findMany({
      where: { companyId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
    return instances.map(toWhatsAppInstanceDTO);
  }

  static async get(companyId: string, instanceId: string): Promise<WhatsAppInstance> {
    const instance = await prisma.whatsAppInstance.findFirst({
      where: { id: instanceId, companyId },
    });
    if (!instance) {
      throw new ApiError(404, "Instância do WhatsApp não encontrada.", "INSTANCE_NOT_FOUND");
    }
    return instance;
  }

  static async create(
    companyId: string,
    input: CreateWhatsAppInstanceInput,
    appBaseUrl: string,
  ): Promise<WhatsAppInstanceDTO> {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true },
    });
    if (!company) {
      throw new ApiError(404, "Empresa não encontrada.", "COMPANY_NOT_FOUND");
    }

    const storedApiKey = input.apiKey?.trim()
      ? encryptSecret(input.apiKey.trim())
      : null;
    const evolution = EvolutionService.forInstance({
      serverUrl: input.serverUrl ?? null,
      apiKey: storedApiKey,
    });

    const baseName = slugify(input.name).slice(0, 40) || "instancia";
    const instanceName = `${baseName}-${randomBytes(3).toString("hex")}`;
    const webhookToken = randomBytes(20).toString("hex");
    const webhookUrl = `${appBaseUrl.replace(/\/+$/, "")}/api/webhooks/evolution/${webhookToken}`;

    const created = await evolution.createInstance(instanceName);
    try {
      await evolution.setWebhook(instanceName, webhookUrl);
    } catch (error) {
      await evolution.deleteInstance(instanceName).catch(() => undefined);
      throw error;
    }

    let status: WhatsAppInstance["status"] = "CONNECTING";
    let qrCode = extractEvolutionQrCode(created);
    let phoneNumber = extractEvolutionPhone(created);
    let lastError: string | null = null;

    try {
      const connection = await evolution.connectInstance(instanceName);
      status = connection.state === "DISCONNECTED" ? "CONNECTING" : connection.state;
      qrCode = connection.qrCode ?? qrCode;
      phoneNumber = connection.phoneNumber ?? phoneNumber;
      if (status === "CONNECTED") qrCode = null;
    } catch (error) {
      lastError = error instanceof ApiError ? error.message : "Não foi possível gerar o QR Code.";
      status = "DISCONNECTED";
    }

    const existingCount = await prisma.whatsAppInstance.count({ where: { companyId } });
    const makeDefault = input.setDefault === true || existingCount === 0;

    const instance = await prisma.$transaction(async (tx) => {
      if (makeDefault) {
        await tx.whatsAppInstance.updateMany({
          where: { companyId, isDefault: true },
          data: { isDefault: false },
        });
      }
      return tx.whatsAppInstance.create({
        data: {
          companyId,
          name: input.name.trim(),
          instanceName,
          serverUrl: input.serverUrl ?? null,
          apiKey: storedApiKey,
          webhookToken,
          status,
          qrCode,
          phoneNumber,
          isDefault: makeDefault,
          lastConnectedAt: status === "CONNECTED" ? new Date() : null,
          lastError,
        },
      });
    });

    return toWhatsAppInstanceDTO(instance);
  }

  static async update(
    companyId: string,
    instanceId: string,
    input: UpdateWhatsAppInstanceInput,
  ): Promise<WhatsAppInstanceDTO> {
    const instance = await WhatsAppService.get(companyId, instanceId);
    const updated = await prisma.$transaction(async (tx) => {
      if (input.isDefault === true) {
        await tx.whatsAppInstance.updateMany({
          where: { companyId, isDefault: true, id: { not: instance.id } },
          data: { isDefault: false },
        });
      }
      return tx.whatsAppInstance.update({
        where: { id: instance.id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
        },
      });
    });
    return toWhatsAppInstanceDTO(updated);
  }

  static async connect(companyId: string, instanceId: string): Promise<WhatsAppInstanceDTO> {
    const instance = await WhatsAppService.get(companyId, instanceId);
    const evolution = EvolutionService.forInstance(instance);
    const connection = await evolution.connectInstance(instance.instanceName);
    const status = connection.state === "DISCONNECTED" ? "CONNECTING" : connection.state;
    const updated = await prisma.whatsAppInstance.update({
      where: { id: instance.id },
      data: {
        status,
        qrCode: status === "CONNECTED" ? null : connection.qrCode ?? instance.qrCode,
        phoneNumber: connection.phoneNumber ?? instance.phoneNumber,
        lastConnectedAt: status === "CONNECTED" ? new Date() : instance.lastConnectedAt,
        lastError: null,
      },
    });
    return toWhatsAppInstanceDTO(updated);
  }

  static async refreshStatus(
    companyId: string,
    instanceId: string,
  ): Promise<WhatsAppInstanceDTO> {
    const instance = await WhatsAppService.get(companyId, instanceId);
    const evolution = EvolutionService.forInstance(instance);
    const connection = await evolution.getConnectionState(instance.instanceName);
    const updated = await prisma.whatsAppInstance.update({
      where: { id: instance.id },
      data: {
        status: connection.state,
        qrCode: connection.state === "CONNECTED" ? null : connection.qrCode ?? instance.qrCode,
        phoneNumber: connection.phoneNumber ?? instance.phoneNumber,
        lastConnectedAt:
          connection.state === "CONNECTED"
            ? instance.lastConnectedAt ?? new Date()
            : instance.lastConnectedAt,
        lastError: connection.state === "ERROR" ? instance.lastError : null,
      },
    });
    return toWhatsAppInstanceDTO(updated);
  }

  static async disconnect(
    companyId: string,
    instanceId: string,
  ): Promise<WhatsAppInstanceDTO> {
    const instance = await WhatsAppService.get(companyId, instanceId);
    try {
      const evolution = EvolutionService.forInstance(instance);
      await evolution.logoutInstance(instance.instanceName);
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : "Falha ao desconectar na Evolution API.";
      console.warn(`[whatsapp] Logout com aviso (${instance.instanceName}): ${message}`);
    }
    const updated = await prisma.whatsAppInstance.update({
      where: { id: instance.id },
      data: { status: "DISCONNECTED", qrCode: null, lastError: null },
    });
    return toWhatsAppInstanceDTO(updated);
  }

  static async reconnect(
    companyId: string,
    instanceId: string,
  ): Promise<WhatsAppInstanceDTO> {
    const instance = await WhatsAppService.get(companyId, instanceId);
    const evolution = EvolutionService.forInstance(instance);
    try {
      await evolution.logoutInstance(instance.instanceName);
    } catch {
      // instância já pode estar desconectada
    }
    const connection = await evolution.connectInstance(instance.instanceName);
    const status = connection.state === "DISCONNECTED" ? "CONNECTING" : connection.state;
    const updated = await prisma.whatsAppInstance.update({
      where: { id: instance.id },
      data: {
        status,
        qrCode: status === "CONNECTED" ? null : connection.qrCode,
        phoneNumber: connection.phoneNumber ?? instance.phoneNumber,
        lastConnectedAt: status === "CONNECTED" ? new Date() : instance.lastConnectedAt,
        lastError: null,
      },
    });
    return toWhatsAppInstanceDTO(updated);
  }

  static async remove(companyId: string, instanceId: string): Promise<void> {
    const instance = await WhatsAppService.get(companyId, instanceId);
    try {
      const evolution = EvolutionService.forInstance(instance);
      await evolution.deleteInstance(instance.instanceName);
    } catch (error) {
      const message =
        error instanceof ApiError ? error.message : "Falha ao excluir na Evolution API.";
      console.warn(`[whatsapp] Exclusão com aviso (${instance.instanceName}): ${message}`);
    }
    await prisma.$transaction(async (tx) => {
      await tx.whatsAppInstance.delete({ where: { id: instance.id } });
      if (instance.isDefault) {
        const next = await tx.whatsAppInstance.findFirst({
          where: { companyId },
          orderBy: { createdAt: "asc" },
        });
        if (next) {
          await tx.whatsAppInstance.update({
            where: { id: next.id },
            data: { isDefault: true },
          });
        }
      }
    });
  }

  static async resolveSendingInstance(
    companyId: string,
    preferredId?: string | null,
  ): Promise<WhatsAppInstance | null> {
    if (preferredId) {
      const preferred = await prisma.whatsAppInstance.findFirst({
        where: { id: preferredId, companyId },
      });
      if (!preferred) return null;
      return preferred.status === "CONNECTED" ? preferred : null;
    }
    return prisma.whatsAppInstance.findFirst({
      where: { companyId, status: "CONNECTED" },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
  }

  static async sync(companyId: string, instanceId: string): Promise<{
    contactsSynced: number;
    chatsSynced: number;
    messagesSynced: number;
    customersSynced: number;
    contactsUpdated: number;
  }> {
    const instance = await WhatsAppService.get(companyId, instanceId);
    const evolution = EvolutionService.forInstance(instance);
    const connection = await evolution.getConnectionState(instance.instanceName);
    if (connection.state !== "CONNECTED") {
      await prisma.whatsAppInstance.update({
        where: { id: instance.id },
        data: { status: connection.state, qrCode: connection.qrCode ?? instance.qrCode },
      });
      throw new ApiError(
        409,
        "Conecte o WhatsApp antes de sincronizar contatos e conversas.",
        "WHATSAPP_NOT_CONNECTED",
      );
    }

    const [contacts, chats] = await Promise.all([
      evolution.findContacts(instance.instanceName),
      evolution.findChats(instance.instanceName).catch(() => []),
    ]);

    let contactsSynced = 0;
    for (const record of contacts) {
      const synced = await WhatsAppService.upsertContactFromEvolution(
        companyId,
        instance.id,
        record,
      );
      if (synced) contactsSynced += 1;
    }

    let chatsSynced = 0;
    for (const chat of chats) {
      const synced = await WhatsAppService.upsertChatFromEvolution(
        companyId,
        instance.id,
        chat,
      );
      if (synced) chatsSynced += 1;
    }

    let messagesSynced = 0;
    try {
      const messages = await evolution.findMessages(instance.instanceName, { limit: 200 });
      for (const rawMessage of messages) {
        const result = await WhatsAppService.ingestEvolutionMessage(
          companyId,
          instance.id,
          rawMessage,
        );
        if (result?.message) messagesSynced += 1;
      }
    } catch (error) {
      console.warn(
        `[whatsapp] Não foi possível sincronizar mensagens (${instance.instanceName}):`,
        error instanceof Error ? error.message : error,
      );
    }

    const local = await ContactService.syncLocalBase(companyId);
    await prisma.whatsAppInstance.update({
      where: { id: instance.id },
      data: {
        status: "CONNECTED",
        qrCode: null,
        lastSyncAt: new Date(),
        lastConnectedAt: instance.lastConnectedAt ?? new Date(),
        lastError: null,
        phoneNumber: connection.phoneNumber ?? instance.phoneNumber,
      },
    });

    return {
      contactsSynced,
      chatsSynced,
      messagesSynced,
      customersSynced: local.customersSynced,
      contactsUpdated: local.contactsUpdated,
    };
  }

  static async upsertContactFromEvolution(
    companyId: string,
    instanceId: string,
    record: unknown,
  ): Promise<WhatsAppContact | null> {
    const root = asRecord(record);
    const jid =
      str(root.id) ||
      str(root.remoteJid) ||
      str(root.jid) ||
      str(asRecord(root.key).remoteJid);
    if (!jid) return null;
    const parsed = phoneFromJid(jid);
    if (parsed.isBroadcast || parsed.phone.length < 6) return null;
    if (parsed.isGroup || root.isGroup === true) return null;

    const name = str(root.name) || str(root.contactName);
    const pushName = str(root.pushName) || str(root.notify);
    const profilePictureUrl =
      str(root.profilePicUrl) ||
      str(root.profilePictureUrl) ||
      str(root.avatar);
    const isSaved =
      typeof root.isSaved === "boolean" ? root.isSaved : Boolean(name);

    return upsertWhatsAppContact(companyId, {
      phone: parsed.phone,
      remoteJid: jid,
      name,
      pushName,
      profilePictureUrl,
      isSaved,
      isGroup: false,
      fromWhatsApp: true,
      instanceId,
    });
  }

  static async upsertChatFromEvolution(
    companyId: string,
    instanceId: string,
    record: unknown,
  ): Promise<WhatsAppContact | null> {
    const root = asRecord(record);
    const jid = str(root.remoteJid) || str(root.id) || str(root.jid);
    if (!jid) return null;
    const parsed = phoneFromJid(jid);
    if (parsed.isBroadcast || parsed.isGroup || parsed.phone.length < 6) return null;

    const lastMessage = asRecord(root.lastMessage);
    const lastMessageContent = extractMessageText(lastMessage);
    const timestamp = parseMessageTimestamp(
      lastMessage.messageTimestamp ?? root.updatedAt ?? root.createdAt,
    );
    const fromMe = Boolean(asRecord(lastMessage.key).fromMe);

    return upsertWhatsAppContact(companyId, {
      phone: parsed.phone,
      remoteJid: jid,
      name: str(root.name) || str(root.contactName),
      pushName: str(root.pushName),
      profilePictureUrl: str(root.profilePicUrl) || str(root.profilePictureUrl),
      isSaved: Boolean(str(root.name) || str(root.contactName)),
      fromWhatsApp: true,
      hasConversation: true,
      instanceId,
      lastMessageAt: timestamp,
      lastMessagePreview: lastMessageContent || null,
      lastMessageFromMe: lastMessage ? fromMe : undefined,
    });
  }

  static async ingestEvolutionMessage(
    companyId: string,
    instanceId: string,
    rawMessage: unknown,
    options: { directionHint?: "INBOUND" | "OUTBOUND" | null } = {},
  ): Promise<{ message: WhatsAppMessage | null; contact: WhatsAppContact | null; replied: boolean }> {
    const raw = asRecord(rawMessage);
    const key = asRecord(raw.key);
    const remoteJid = str(key.remoteJid) || str(raw.remoteJid);
    if (!remoteJid) return { message: null, contact: null, replied: false };
    const parsed = phoneFromJid(remoteJid);
    if (parsed.isBroadcast || parsed.isGroup || parsed.phone.length < 6) {
      return { message: null, contact: null, replied: false };
    }

    const evolutionMessageId = str(key.id) || str(raw.id);
    if (evolutionMessageId) {
      const existing = await prisma.whatsAppMessage.findFirst({
        where: { companyId, evolutionMessageId },
      });
      if (existing) {
        return { message: existing, contact: null, replied: false };
      }
    }

    const fromMe =
      options.directionHint === "OUTBOUND"
        ? true
        : options.directionHint === "INBOUND"
          ? false
          : Boolean(key.fromMe ?? raw.fromMe);
    const timestamp = parseMessageTimestamp(
      raw.messageTimestamp ?? raw.timestamp ?? raw.createdAt,
    );
    const content = extractMessageText(raw);
    const pushName = str(raw.pushName);
    const messageType = str(raw.messageType) || "text";
    const status = fromMe
      ? mapEvolutionMessageStatus(raw.status) ?? "SENT"
      : "RECEIVED";

    const contact = await upsertWhatsAppContact(companyId, {
      phone: parsed.phone,
      remoteJid,
      pushName,
      isSaved: false,
      fromWhatsApp: true,
      hasConversation: true,
      instanceId,
      lastMessageAt: timestamp,
      lastMessagePreview: content || `[${messageType}]`,
      lastMessageFromMe: fromMe,
    });

    let campaignId: string | null = null;
    let recipientId: string | null = null;
    let replied = false;

    if (!fromMe) {
      const recipient = await prisma.campaignRecipient.findFirst({
        where: {
          companyId,
          contactId: contact.id,
          sentAt: { not: null },
          campaign: { status: { not: "DRAFT" } },
        },
        orderBy: { sentAt: "desc" },
        include: { campaign: { select: { id: true, status: true } } },
      });
      if (recipient) {
        campaignId = recipient.campaignId;
        recipientId = recipient.id;
        const replyTimeSeconds = recipient.sentAt
          ? Math.max(0, Math.floor((timestamp.getTime() - recipient.sentAt.getTime()) / 1000))
          : null;
        const firstReply = recipient.repliedAt === null;
        if (firstReply) {
          await prisma.campaignRecipient.update({
            where: { id: recipient.id },
            data: { repliedAt: timestamp, replyTimeSeconds },
          });
          replied = true;
        }
        await prisma.campaignEvent.create({
          data: {
            companyId,
            campaignId: recipient.campaignId,
            recipientId: recipient.id,
            contactId: contact.id,
            type: "REPLY_RECEIVED",
            source: "whatsapp",
            metadata: {
              firstReply,
              messageId: evolutionMessageId,
              replyTimeSeconds,
              preview: content.slice(0, 200),
            } satisfies Prisma.InputJsonObject,
            occurredAt: timestamp,
          },
        });
      }
    }

    const message = await prisma.whatsAppMessage.create({
      data: {
        companyId,
        instanceId,
        contactId: contact.id,
        campaignId,
        recipientId,
        evolutionMessageId,
        direction: fromMe ? "OUTBOUND" : "INBOUND",
        fromMe,
        messageType,
        content: content || null,
        status,
        sentAt: fromMe ? timestamp : null,
        raw: raw as Prisma.InputJsonValue,
      },
    });

    return { message, contact, replied };
  }

  static async updateMessageStatus(input: {
    companyId: string;
    instanceId: string | null;
    evolutionMessageId: string | null;
    status: WhatsAppMessageStatus | null;
  }): Promise<void> {
    if (!input.evolutionMessageId || !input.status) return;
    const message = await prisma.whatsAppMessage.findFirst({
      where: { companyId: input.companyId, evolutionMessageId: input.evolutionMessageId },
    });
    if (!message) return;

    const now = new Date();
    const data: Prisma.WhatsAppMessageUpdateInput = {};
    if (input.status === "FAILED") {
      data.status = "FAILED";
    } else if (input.status === "DELIVERED" && !message.deliveredAt) {
      data.deliveredAt = now;
      if ((STATUS_RANK[message.status] ?? 0) < STATUS_RANK.DELIVERED) {
        data.status = "DELIVERED";
      }
    } else if (input.status === "READ" && !message.readAt) {
      data.readAt = now;
      data.deliveredAt = message.deliveredAt ?? now;
      data.status = "READ";
    } else if (input.status === "SENT" && message.status === "PENDING") {
      data.status = "SENT";
    }
    if (Object.keys(data).length === 0) return;

    await prisma.whatsAppMessage.update({ where: { id: message.id }, data });

    if (!message.recipientId || !message.campaignId) return;
    if (input.status === "DELIVERED" || input.status === "READ") {
      const recipient = await prisma.campaignRecipient.findUnique({
        where: { id: message.recipientId },
      });
      if (recipient) {
        const nextStatus = higherStatus(recipient.status, input.status);
        await prisma.campaignRecipient.update({
          where: { id: recipient.id },
          data: {
            deliveredAt: recipient.deliveredAt ?? now,
            readAt: input.status === "READ" ? recipient.readAt ?? now : recipient.readAt,
            status: nextStatus,
          },
        });
        await ensureCampaignEventOnce({
          companyId: input.companyId,
          campaignId: message.campaignId,
          recipientId: recipient.id,
          contactId: recipient.contactId,
          type: input.status === "READ" ? "MESSAGE_READ" : "MESSAGE_DELIVERED",
        });
      }
    }
  }

  static async sendText(
    companyId: string,
    instance: WhatsAppInstance,
    contact: WhatsAppContact,
    text: string,
    link?: { campaignId?: string | null; recipientId?: string | null },
  ): Promise<{ messageId: string | null; message: WhatsAppMessage | null }> {
    const evolution = EvolutionService.forInstance(instance);
    const result = await evolution.sendText(instance.instanceName, contact.phone, text);
    const existing = result.messageId
      ? await prisma.whatsAppMessage.findFirst({
          where: { companyId, evolutionMessageId: result.messageId },
        })
      : null;
    if (existing) {
      const updated = await prisma.whatsAppMessage.update({
        where: { id: existing.id },
        data: {
          content: text,
          status: "SENT",
          campaignId: existing.campaignId ?? link?.campaignId ?? null,
          recipientId: existing.recipientId ?? link?.recipientId ?? null,
          contactId: existing.contactId ?? contact.id,
        },
      });
      return { messageId: result.messageId, message: updated };
    }
    const message = await prisma.whatsAppMessage.create({
      data: {
        companyId,
        instanceId: instance.id,
        contactId: contact.id,
        campaignId: link?.campaignId ?? null,
        recipientId: link?.recipientId ?? null,
        evolutionMessageId: result.messageId,
        direction: "OUTBOUND",
        fromMe: true,
        messageType: "text",
        content: text,
        status: "SENT",
        sentAt: new Date(),
        raw: (result.raw ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
    return { messageId: result.messageId, message };
  }

  static async webhookUrlFor(instance: WhatsAppInstance, appBaseUrl: string): Promise<string> {
    return `${appBaseUrl.replace(/\/+$/, "")}/api/webhooks/evolution/${instance.webhookToken}`;
  }

  static async touchLastSync(companyId: string, instanceId: string): Promise<void> {
    await prisma.whatsAppInstance.updateMany({
      where: { id: instanceId, companyId },
      data: { lastSyncAt: new Date() },
    });
  }
}

export { dateKeyFromDbDate, extractEvolutionQrCode, extractEvolutionState, getMarketingTimezone };
