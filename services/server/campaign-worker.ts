import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/http";
import {
  buildTrackingUrl,
  dateKeyFromDbDate,
  formatDateKeyInZone,
} from "@/lib/marketing-utils";
import { prisma } from "@/lib/prisma";
import { renderCampaignForContact } from "@/services/server/campaigns";
import { ensureMenuConfig } from "@/services/server/menu";
import { WhatsAppService } from "@/services/server/whatsapp";

interface WorkerSummary {
  campaignsChecked: number;
  processed: number;
  sent: number;
  failed: number;
  skipped: number;
  finishedCampaigns: number;
  errors: string[];
}

let ticking = false;

function baseUrl(): string {
  const configured = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.trim().replace(/\/+$/, "");
  return `http://localhost:${process.env.PORT || "3000"}`;
}

export async function runCampaignWorkerTick(options: {
  campaignId?: string;
  companyId?: string;
  batchSize?: number;
  now?: Date;
} = {}): Promise<WorkerSummary> {
  const summary: WorkerSummary = {
    campaignsChecked: 0,
    processed: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    finishedCampaigns: 0,
    errors: [],
  };

  if (ticking) {
    summary.errors.push("Worker já está em execução.");
    return summary;
  }
  ticking = true;
  const now = options.now ?? new Date();
  const batchSize = Math.min(Math.max(options.batchSize ?? 10, 1), 100);

  try {
    const staleCutoff = new Date(now.getTime() - 10 * 60 * 1000);
    await prisma.campaignRecipient.updateMany({
      where: {
        status: "SENDING",
        updatedAt: { lt: staleCutoff },
        ...(options.companyId ? { companyId: options.companyId } : {}),
      },
      data: {
        status: "SCHEDULED",
        scheduledAt: now,
        lastError: "Envio recuperado após interrupção do worker.",
      },
    });

    const campaigns = await prisma.marketingCampaign.findMany({
      where: {
        status: "ACTIVE",
        ...(options.companyId ? { companyId: options.companyId } : {}),
        ...(options.campaignId ? { id: options.campaignId } : {}),
      },
      orderBy: { createdAt: "asc" },
    });

    for (const campaign of campaigns) {
      summary.campaignsChecked += 1;
      try {
        await processCampaign(campaign, now, batchSize, summary);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Erro ao processar campanha.";
        summary.errors.push(`${campaign.name}: ${message}`);
        console.error(`[marketing-worker] Campanha ${campaign.id}:`, error);
      }
    }
  } finally {
    ticking = false;
  }

  return summary;
}

async function processCampaign(
  campaign: Awaited<ReturnType<typeof prisma.marketingCampaign.findFirstOrThrow>>,
  now: Date,
  batchSize: number,
  summary: WorkerSummary,
): Promise<void> {
  const companyId = campaign.companyId;

  const endKey = campaign.endDate ? dateKeyFromDbDate(campaign.endDate) : null;
  const todayKey = formatDateKeyInZone(now);
  if (endKey && todayKey > endKey) {
    await expireCampaign(campaign.id, companyId, summary);
    return;
  }

  const instance = await WhatsAppService.resolveSendingInstance(
    companyId,
    campaign.instanceId,
  );
  if (!instance) {
    await maybeFinishCampaign(campaign.id, companyId, summary);
    return;
  }

  const dueRecipients = await prisma.campaignRecipient.findMany({
    where: {
      companyId,
      campaignId: campaign.id,
      status: "SCHEDULED",
      scheduledAt: { lte: now },
    },
    include: {
      contact: true,
    },
    orderBy: { scheduledAt: "asc" },
    take: batchSize,
  });

  if (dueRecipients.length === 0) {
    await maybeFinishCampaign(campaign.id, companyId, summary);
    return;
  }

  const [company, marketingConfig, menu] = await Promise.all([
    prisma.company.findUnique({ where: { id: companyId }, select: { name: true } }),
    prisma.marketingConfig.findUnique({
      where: { companyId },
      select: { campaignMinIntervalDays: true },
    }),
    prisma.menuConfig.findUnique({
      where: { companyId },
      select: { slug: true },
    }),
  ]);
  const companyName = company?.name ?? "Nossa loja";
  const menuSlug = menu?.slug ?? (await ensureMenuConfig(companyId)).slug;
  const path = campaign.linkPath?.startsWith("/")
    ? campaign.linkPath
    : `/cardapio/${menuSlug}`;
  const minIntervalDays =
    campaign.minIntervalDays ?? marketingConfig?.campaignMinIntervalDays ?? 7;

  for (const recipient of dueRecipients) {
    const claimed = await prisma.campaignRecipient.updateMany({
      where: { id: recipient.id, status: "SCHEDULED" },
      data: { status: "SENDING", updatedAt: new Date() },
    });
    if (claimed.count === 0) continue;
    summary.processed += 1;

    try {
      const contact = recipient.contact;
      if (contact.isGroup || contact.phone.replace(/\D/g, "").length < 8) {
        await markSkipped(campaign.id, companyId, recipient.id, recipient.contactId, "Contato inválido para envio.");
        summary.skipped += 1;
        continue;
      }

      if (minIntervalDays > 0) {
        const cutoff = new Date(now.getTime() - minIntervalDays * 86400000);
        const recent = await prisma.campaignRecipient.findFirst({
          where: {
            companyId,
            contactId: contact.id,
            campaignId: { not: campaign.id },
            status: { in: ["SENT", "DELIVERED", "READ"] },
            sentAt: { gte: cutoff },
          },
          select: { id: true },
        });
        if (recent) {
          await markSkipped(
            campaign.id,
            companyId,
            recipient.id,
            recipient.contactId,
            `Intervalo mínimo entre campanhas (${minIntervalDays} dias)`,
          );
          summary.skipped += 1;
          continue;
        }
      }

      const trackingUrl =
        recipient.trackingUrl ??
        buildTrackingUrl(
          baseUrl(),
          path,
          campaign.trackingCode,
          contact.trackingToken,
        );
      const messageText = renderCampaignForContact(
        campaign,
        contact,
        companyName,
        trackingUrl,
        now,
      );

      const sent = await WhatsAppService.sendText(
        companyId,
        instance,
        contact,
        messageText,
        { campaignId: campaign.id, recipientId: recipient.id },
      );

      await prisma.$transaction(async (tx) => {
        await tx.campaignRecipient.update({
          where: { id: recipient.id },
          data: {
            status: "SENT",
            sentAt: new Date(),
            attempts: { increment: 1 },
            lastError: null,
            renderedMessage: messageText,
            trackingUrl,
          },
        });
        await tx.campaignEvent.create({
          data: {
            id: randomUUID(),
            companyId,
            campaignId: campaign.id,
            recipientId: recipient.id,
            contactId: recipient.contactId,
            type: "MESSAGE_SENT",
            source: "campanha",
            metadata: {
              evolutionMessageId: sent.messageId,
              instanceName: instance.name,
              attempt: recipient.attempts + 1,
            } satisfies Prisma.InputJsonObject,
            occurredAt: new Date(),
          },
        });
      });
      summary.sent += 1;
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Falha ao enviar mensagem.";
      const attempts = recipient.attempts + 1;
      const maxAttempts = 3;
      if (attempts < maxAttempts) {
        const retryDelayMs = 60_000 * attempts;
        await prisma.$transaction(async (tx) => {
          await tx.campaignRecipient.update({
            where: { id: recipient.id },
            data: {
              status: "SCHEDULED",
              attempts,
              scheduledAt: new Date(Date.now() + retryDelayMs),
              lastError: `Tentativa ${attempts} falhou: ${message.slice(0, 400)}`,
            },
          });
          await tx.campaignEvent.create({
            data: {
              id: randomUUID(),
              companyId,
              campaignId: campaign.id,
              recipientId: recipient.id,
              contactId: recipient.contactId,
              type: "MESSAGE_FAILED",
              source: "campanha",
              metadata: {
                attempt: attempts,
                willRetry: true,
                retryInSeconds: Math.round(retryDelayMs / 1000),
                error: message.slice(0, 400),
              } satisfies Prisma.InputJsonObject,
            },
          });
        });
      } else {
        await prisma.$transaction(async (tx) => {
          await tx.campaignRecipient.update({
            where: { id: recipient.id },
            data: {
              status: "FAILED",
              attempts,
              lastError: message.slice(0, 500),
            },
          });
          await tx.campaignEvent.create({
            data: {
              id: randomUUID(),
              companyId,
              campaignId: campaign.id,
              recipientId: recipient.id,
              contactId: recipient.contactId,
              type: "MESSAGE_FAILED",
              source: "campanha",
              metadata: {
                attempt: attempts,
                willRetry: false,
                error: message.slice(0, 400),
              } satisfies Prisma.InputJsonObject,
            },
          });
        });
        summary.failed += 1;
      }
    }
  }

  await maybeFinishCampaign(campaign.id, companyId, summary);
}

async function markSkipped(
  campaignId: string,
  companyId: string,
  recipientId: string,
  contactId: string,
  reason: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.campaignRecipient.update({
      where: { id: recipientId },
      data: { status: "SKIPPED", lastError: reason, scheduledAt: null },
    });
    await tx.campaignEvent.create({
      data: {
        id: randomUUID(),
        companyId,
        campaignId,
        recipientId,
        contactId,
        type: "MESSAGE_SKIPPED",
        source: "campanha",
        metadata: { reason } satisfies Prisma.InputJsonObject,
      },
    });
  });
}

async function expireCampaign(
  campaignId: string,
  companyId: string,
  summary: WorkerSummary,
): Promise<void> {
  await prisma.campaignRecipient.updateMany({
    where: {
      companyId,
      campaignId,
      status: { in: ["PENDING", "SCHEDULED"] },
    },
    data: {
      status: "SKIPPED",
      lastError: "Período da campanha encerrado antes do envio.",
    },
  });
  await prisma.marketingCampaign.update({
    where: { id: campaignId },
    data: { status: "FINISHED", finishedAt: new Date() },
  });
  summary.finishedCampaigns += 1;
}

async function maybeFinishCampaign(
  campaignId: string,
  companyId: string,
  summary: WorkerSummary,
): Promise<void> {
  const pending = await prisma.campaignRecipient.count({
    where: {
      companyId,
      campaignId,
      status: { in: ["PENDING", "SCHEDULED", "SENDING"] },
    },
  });
  if (pending > 0) return;
  const updated = await prisma.marketingCampaign.updateMany({
    where: { id: campaignId, companyId, status: "ACTIVE" },
    data: { status: "FINISHED", finishedAt: new Date() },
  });
  if (updated.count > 0) summary.finishedCampaigns += 1;
}

export function startCampaignWorker(): void {
  if (process.env.MARKETING_WORKER_ENABLED === "false") {
    console.log("[marketing-worker] Desabilitado por MARKETING_WORKER_ENABLED=false");
    return;
  }
  const globalState = globalThis as unknown as { __pedejaMarketingWorker?: boolean };
  if (globalState.__pedejaMarketingWorker) return;
  globalState.__pedejaMarketingWorker = true;

  const parsed = Number.parseInt(process.env.MARKETING_WORKER_INTERVAL_MS || "15000", 10);
  const intervalMs = Number.isFinite(parsed) ? Math.max(5000, parsed) : 15000;

  const tick = () => {
    void runCampaignWorkerTick().catch((error) => {
      console.error("[marketing-worker] Falha na execução:", error);
    });
  };

  const interval = setInterval(tick, intervalMs);
  interval.unref?.();
  const initial = setTimeout(tick, 8000);
  initial.unref?.();
  console.log(`[marketing-worker] Worker de campanhas ativo (intervalo ${intervalMs}ms).`);
}
