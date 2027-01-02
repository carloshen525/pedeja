import { z } from "zod";
import {
  CAMPAIGN_SEGMENTS,
  CAMPAIGN_STATUSES,
} from "@/types/marketing-intelligent";

function emptyToNull(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return value;
}

function emptyToUndefined(value: unknown): unknown {
  if (typeof value === "string" && value.trim().length === 0) return undefined;
  return value;
}

const dateOnly = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida. Use o formato AAAA-MM-DD.")
    .nullable()
    .optional(),
);

const timeOnly = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido. Use o formato HH:MM.");

export const createWhatsAppInstanceSchema = z.object({
  name: z
    .string({ required_error: "Informe um nome para a instância." })
    .trim()
    .min(2, "O nome da instância deve ter pelo menos 2 caracteres.")
    .max(80, "O nome da instância deve ter no máximo 80 caracteres."),
  serverUrl: z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .max(500, "URL do servidor Evolution muito longa.")
      .url("URL do servidor Evolution inválida.")
      .nullable()
      .optional(),
  ),
  apiKey: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(600, "API Key muito longa.").optional(),
  ),
  setDefault: z.boolean().optional(),
});

export const updateWhatsAppInstanceSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    isDefault: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const campaignTemplateInputSchema = z.object({
  name: z
    .string({ required_error: "Informe um nome para o modelo." })
    .trim()
    .min(2, "O nome do modelo deve ter pelo menos 2 caracteres.")
    .max(80, "O nome do modelo deve ter no máximo 80 caracteres."),
  description: z.preprocess(
    emptyToNull,
    z.string().trim().max(300, "Descrição muito longa.").nullable().optional(),
  ),
  body: z
    .string({ required_error: "Informe a mensagem do modelo." })
    .trim()
    .min(1, "Informe a mensagem do modelo.")
    .max(4000, "A mensagem deve ter no máximo 4000 caracteres."),
  active: z.boolean().optional(),
});

export const createCampaignTemplateSchema = campaignTemplateInputSchema;

export const updateCampaignTemplateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "O nome do modelo deve ter pelo menos 2 caracteres.")
      .max(80, "O nome do modelo deve ter no máximo 80 caracteres.")
      .optional(),
    description: z.preprocess(
      emptyToNull,
      z.string().trim().max(300, "Descrição muito longa.").nullable().optional(),
    ),
    body: z
      .string()
      .trim()
      .min(1, "Informe a mensagem do modelo.")
      .max(4000, "A mensagem deve ter no máximo 4000 caracteres.")
      .optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

const trackingCodeSchema = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .toLowerCase()
    .max(60, "O código de rastreamento deve ter no máximo 60 caracteres.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use apenas letras minúsculas, números e hífens no código de rastreamento.",
    )
    .nullable()
    .optional(),
);

const campaignFields = {
  name: z
    .string({ required_error: "Informe o nome da campanha." })
    .trim()
    .min(2, "O nome da campanha deve ter pelo menos 2 caracteres.")
    .max(120, "O nome da campanha deve ter no máximo 120 caracteres."),
  description: z.preprocess(
    emptyToNull,
    z.string().trim().max(500, "Descrição muito longa.").nullable().optional(),
  ),
  messageBody: z
    .string({ required_error: "Informe a mensagem da campanha." })
    .trim()
    .min(1, "Informe a mensagem da campanha.")
    .max(4000, "A mensagem deve ter no máximo 4000 caracteres."),
  templateId: z.preprocess(
    emptyToNull,
    z.string().trim().max(60).nullable().optional(),
  ),
  segment: z.enum(CAMPAIGN_SEGMENTS).optional(),
  segmentRules: z.record(z.unknown()).nullable().optional(),
  inactiveDays: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : value),
    z.coerce
      .number()
      .int("Informe um número inteiro de dias.")
      .min(1, "Informe ao menos 1 dia.")
      .max(3650, "Máximo de 3650 dias.")
      .nullable()
      .optional(),
  ),
  startDate: dateOnly,
  endDate: dateOnly,
  startTime: timeOnly.optional(),
  endTime: timeOnly.optional(),
  weekdays: z
    .array(z.coerce.number().int().min(0).max(6))
    .min(1, "Selecione ao menos um dia da semana.")
    .max(7)
    .optional(),
  dailyLimit: z.coerce
    .number({ invalid_type_error: "Limite diário inválido." })
    .int("O limite diário deve ser um número inteiro.")
    .min(1, "O limite diário deve ser ao menos 1.")
    .max(100000, "O limite diário máximo é 100000.")
    .optional(),
  intervalMinSeconds: z.coerce
    .number()
    .int("Intervalo inválido.")
    .min(1, "O intervalo mínimo deve ser de ao menos 1 segundo.")
    .max(86400, "Intervalo máximo de 86400 segundos.")
    .optional(),
  intervalMaxSeconds: z.coerce
    .number()
    .int("Intervalo inválido.")
    .min(1, "O intervalo máximo deve ser de ao menos 1 segundo.")
    .max(86400, "Intervalo máximo de 86400 segundos.")
    .optional(),
  minIntervalDays: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : value),
    z.coerce
      .number()
      .int("Informe um número inteiro de dias.")
      .min(0, "Mínimo de 0 dias.")
      .max(3650, "Máximo de 3650 dias.")
      .nullable()
      .optional(),
  ),
  instanceId: z.preprocess(
    emptyToNull,
    z.string().trim().max(60).nullable().optional(),
  ),
  trackingCode: trackingCodeSchema,
  linkPath: z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .max(300, "Caminho do link muito longo.")
      .regex(/^\/[^\s]*$/, "O caminho do link deve começar com /.")
      .nullable()
      .optional(),
  ),
};

export const createCampaignSchema = z.object(campaignFields);

export const updateCampaignSchema = z
  .object({
    ...campaignFields,
    name: campaignFields.name.optional(),
    messageBody: campaignFields.messageBody.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const campaignListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(50),
  status: z.enum(CAMPAIGN_STATUSES).optional(),
  search: z.string().trim().max(120).optional(),
});

const contactSources = [
  "all",
  "whatsapp",
  "saved",
  "unsaved",
  "conversation",
  "customers",
  "orders",
] as const;
export type ContactSourceFilter = (typeof contactSources)[number];

export const contactsListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(50),
  search: z.string().trim().max(120).optional(),
  source: z.enum(contactSources).optional().default("all"),
});

export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(50),
  campaignId: z.string().trim().max(60).optional(),
  status: z.string().trim().max(30).optional(),
  search: z.string().trim().max(120).optional(),
});

export const dateRangeQuerySchema = z.object({
  from: dateOnly,
  to: dateOnly,
});

export const trackingEventSchema = z.object({
  event: z.enum([
    "menu_open",
    "product_view",
    "menu_engagement",
    "whatsapp_click",
  ]),
  campaignCode: z.string().trim().min(1).max(60),
  cid: z.string().trim().max(80).nullable().optional(),
  productId: z.string().trim().max(80).optional(),
  productName: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  value: z.coerce.number().finite().nonnegative().optional(),
  durationSeconds: z.coerce.number().finite().min(0).max(86400).optional(),
  source: z.string().trim().max(120).optional(),
  sessionId: z.string().trim().max(100).optional(),
});
