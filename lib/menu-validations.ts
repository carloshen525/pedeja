import { z } from "zod";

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

const optionalText = (max: number, label: string) =>
  z.preprocess(
    emptyToNull,
    z
      .string({ invalid_type_error: `${label} inválido.` })
      .trim()
      .max(max, `${label} deve ter no máximo ${max} caracteres.`)
      .nullable()
      .optional(),
  );

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida. Use o formato #RRGGBB.");

const socialUrl = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  },
  z
    .string()
    .trim()
    .max(300, "O link da rede social deve ter no máximo 300 caracteres.")
    .url("Link de rede social inválido.")
    .nullable()
    .optional(),
);

const whatsappSchema = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .transform((value) => value.replace(/\D/g, ""))
    .refine(
      (value) => value.length === 0 || (value.length >= 8 && value.length <= 15),
      "WhatsApp inválido. Informe DDI + DDD + número (somente números, 8 a 15 dígitos).",
    )
    .nullable()
    .optional(),
);

export const updateMenuConfigSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(3, "O slug deve ter pelo menos 3 caracteres.")
      .max(60, "O slug deve ter no máximo 60 caracteres.")
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Use apenas letras minúsculas, números e hífens, sem espaços ou acentos.",
      )
      .optional(),
    description: optionalText(500, "Descrição"),
    address: optionalText(200, "Endereço"),
    openingHours: optionalText(300, "Horário de funcionamento"),
    whatsapp: whatsappSchema,
    primaryColor: hexColor.optional(),
    secondaryColor: hexColor.optional(),
    active: z.boolean().optional(),
    categoryOrder: z.array(z.string().trim().min(1)).max(200).optional(),
    socialLinks: z
      .object({
        instagram: socialUrl,
        facebook: socialUrl,
        tiktok: socialUrl,
      })
      .optional(),
    removeLogo: z.boolean().optional(),
    removeBanner: z.boolean().optional(),
    removeFavicon: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar.",
  });

export const menuFormFields = [
  "slug",
  "description",
  "whatsapp",
  "address",
  "openingHours",
  "primaryColor",
  "secondaryColor",
  "active",
  "categoryOrder",
  "socialLinks",
] as const;

export const updateMarketingConfigSchema = z.object({
  metaPixelEnabled: z.boolean().optional(),
  metaPixelId: z.preprocess(
    emptyToNull,
    z.string().trim().max(30, "Pixel ID muito longo.").nullable().optional(),
  ),
  metaCapiEnabled: z.boolean().optional(),
  metaCapiAccessToken: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(600, "Access Token muito longo.").optional(),
  ),
  clearCapiToken: z.boolean().optional(),
  gtmId: z.preprocess(
    emptyToNull,
    z.string().trim().max(40, "GTM ID muito longo.").nullable().optional(),
  ),
  ga4MeasurementId: z.preprocess(
    emptyToNull,
    z.string().trim().max(40, "Measurement ID muito longo.").nullable().optional(),
  ),
  googleAdsId: z.preprocess(
    emptyToNull,
    z.string().trim().max(40, "ID do Google Ads muito longo.").nullable().optional(),
  ),
  clarityProjectId: z.preprocess(
    emptyToNull,
    z.string().trim().max(40, "Project ID muito longo.").nullable().optional(),
  ),
  tiktokPixelId: z.preprocess(
    emptyToNull,
    z.string().trim().max(40, "TikTok Pixel ID muito longo.").nullable().optional(),
  ),
  linkedinPartnerId: z.preprocess(
    emptyToNull,
    z.string().trim().max(40, "LinkedIn Partner ID muito longo.").nullable().optional(),
  ),
  requireConsent: z.boolean().optional(),
  campaignMinIntervalDays: z.coerce
    .number()
    .int("Intervalo mínimo inválido.")
    .min(0, "O intervalo mínimo não pode ser negativo.")
    .max(3650, "Intervalo mínimo máximo de 3650 dias.")
    .optional(),
  attributionWindowDays: z.coerce
    .number()
    .int("Janela de atribuição inválida.")
    .min(1, "A janela de atribuição deve ser de ao menos 1 dia.")
    .max(365, "A janela de atribuição máxima é 365 dias.")
    .optional(),
});
