import { Prisma, type WhatsAppInstance } from "@prisma/client";
import { ApiError } from "@/lib/http";
import { phoneFromJid } from "@/lib/marketing-utils";
import { prisma } from "@/lib/prisma";
import {
  extractEvolutionPairingCode,
  extractEvolutionPhone,
  extractEvolutionQrCode,
  extractEvolutionState,
} from "@/services/server/evolution";
import {
  mapEvolutionMessageStatus,
  WhatsAppService,
} from "@/services/server/whatsapp";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    const record = asRecord(value);
    if (Array.isArray(record.messages)) return record.messages;
    if (Array.isArray(record.records)) return record.records;
  }
  return value === undefined || value === null ? [] : [value];
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function normalizeEventName(value: unknown): string {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/_/g, ".");
  if (!raw) return "unknown";
  if (raw === "message" || raw === "messages" || raw === "message.upsert") {
    return "messages.upsert";
  }
  if (raw === "send.message" || raw === "send.message.upsert") {
    return "send.message";
  }
  if (raw === "messages.update" || raw === "message.update") {
    return "messages.update";
  }
  if (raw === "contacts.upsert" || raw === "contacts.update") {
    return raw;
  }
  if (raw === "connection.update" || raw === "instance.connection") {
    return "connection.update";
  }
  if (raw === "qrcode.updated" || raw === "qrcode.update" || raw === "qr.updated") {
    return "qrcode.updated";
  }
  return raw;
}

function eventNameFromPayload(payload: Record<string, unknown>): string {
  return (
    str(payload.event) ||
    str(payload.type) ||
    str(payload.webhook) ||
    str(asRecord(payload.data).event) ||
    "unknown"
  );
}

export class WebhookService {
  static async findByToken(token: string): Promise<WhatsAppInstance> {
    const cleaned = token.trim();
    if (!cleaned) {
      throw new ApiError(404, "Webhook não encontrado.", "WEBHOOK_NOT_FOUND");
    }
    const instance = await prisma.whatsAppInstance.findUnique({
      where: { webhookToken: cleaned },
    });
    if (!instance) {
      throw new ApiError(404, "Webhook não encontrado.", "WEBHOOK_NOT_FOUND");
    }
    return instance;
  }

  static async handle(
    token: string,
    rawPayload: unknown,
  ): Promise<{ ok: boolean; event: string; logId: string; processed: boolean }> {
    const instance = await WebhookService.findByToken(token);
    const payload = asRecord(rawPayload);
    const event = normalizeEventName(eventNameFromPayload(payload));

    const log = await prisma.evolutionWebhookLog.create({
      data: {
        companyId: instance.companyId,
        instanceId: instance.id,
        event,
        payload: (rawPayload ?? {}) as Prisma.InputJsonValue,
      },
    });

    try {
      await WebhookService.process(instance, event, payload);
      await prisma.evolutionWebhookLog.update({
        where: { id: log.id },
        data: { processedAt: new Date() },
      });
      return { ok: true, event, logId: log.id, processed: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Falha ao processar webhook.";
      console.error(`[webhook] Erro ao processar ${event}:`, error);
      await prisma.evolutionWebhookLog
        .update({
          where: { id: log.id },
          data: { error: message.slice(0, 1000) },
        })
        .catch(() => undefined);
      return { ok: true, event, logId: log.id, processed: false };
    }
  }

  private static async process(
    instance: WhatsAppInstance,
    event: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const data = payload.data ?? payload;

    switch (event) {
      case "messages.upsert": {
        for (const rawMessage of asArray(data)) {
          await WhatsAppService.ingestEvolutionMessage(
            instance.companyId,
            instance.id,
            rawMessage,
          );
        }
        return;
      }
      case "send.message": {
        for (const rawMessage of asArray(data)) {
          await WhatsAppService.ingestEvolutionMessage(
            instance.companyId,
            instance.id,
            rawMessage,
            { directionHint: "OUTBOUND" },
          );
        }
        return;
      }
      case "messages.update": {
        for (const rawUpdate of asArray(data)) {
          const record = asRecord(rawUpdate);
          const key = asRecord(record.key);
          const evolutionMessageId =
            str(key.id) || str(record.keyId) || str(record.id);
          const update = asRecord(record.update);
          const status = mapEvolutionMessageStatus(
            update.status ?? record.status,
          );
          await WhatsAppService.updateMessageStatus({
            companyId: instance.companyId,
            instanceId: instance.id,
            evolutionMessageId,
            status,
          });
        }
        return;
      }
      case "contacts.upsert":
      case "contacts.update": {
        for (const rawContact of asArray(data)) {
          await WhatsAppService.upsertContactFromEvolution(
            instance.companyId,
            instance.id,
            rawContact,
          );
        }
        return;
      }
      case "connection.update": {
        const state = extractEvolutionState(data);
        const phoneNumber = extractEvolutionPhone(data);
        const rawState = String(
          asRecord(data).state ?? asRecord(data).status ?? "",
        ).toLowerCase();
        const nextStatus =
          state ??
          (rawState === "open"
            ? "CONNECTED"
            : rawState === "connecting"
              ? "CONNECTING"
              : rawState === "close" || rawState === "closed"
                ? "DISCONNECTED"
                : instance.status);
        await prisma.whatsAppInstance.update({
          where: { id: instance.id },
          data: {
            status: nextStatus,
            qrCode: nextStatus === "CONNECTED" ? null : instance.qrCode,
            phoneNumber: phoneNumber ?? instance.phoneNumber,
            lastConnectedAt:
              nextStatus === "CONNECTED"
                ? new Date()
                : instance.lastConnectedAt,
            lastError:
              nextStatus === "ERROR"
                ? str(asRecord(data).statusReason) ?? "Erro informado pela Evolution API."
                : null,
          },
        });
        if (nextStatus === "CONNECTED") {
          const syncTimer = setTimeout(() => {
            void WhatsAppService.sync(instance.companyId, instance.id).catch((error) => {
              console.warn(
                `[whatsapp] Sincronização automática após conexão falhou (${instance.instanceName}):`,
                error instanceof Error ? error.message : error,
              );
            });
          }, 1500);
          syncTimer.unref?.();
        }
        return;
      }
      case "qrcode.updated": {
        const qrCode = extractEvolutionQrCode(data);
        const pairingCode = extractEvolutionPairingCode(data);
        await prisma.whatsAppInstance.update({
          where: { id: instance.id },
          data: {
            status: instance.status === "CONNECTED" ? "CONNECTED" : "CONNECTING",
            qrCode: qrCode ?? instance.qrCode,
            lastError: pairingCode ? `Código de pareamento: ${pairingCode}` : null,
          },
        });
        return;
      }
      default:
        return;
    }
  }

  static async logManualContactSync(
    companyId: string,
    instanceId: string | null,
    summary: Record<string, unknown>,
  ): Promise<void> {
    await prisma.evolutionWebhookLog
      .create({
        data: {
          companyId,
          instanceId,
          event: "sync.local",
          payload: summary as Prisma.InputJsonValue,
          processedAt: new Date(),
        },
      })
      .catch(() => undefined);
  }
}

export { phoneFromJid };
