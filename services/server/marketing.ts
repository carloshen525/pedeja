import type { MarketingConfig } from "@prisma/client";
import { ApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import type {
  MarketingConfigDTO,
  MarketingIntegrationCheck,
  MarketingTestResultDTO,
  UpdateMarketingConfigInput,
} from "@/types/marketing";
import type { PublicMenuAnalyticsDTO } from "@/types/menu";

const PIXEL_RE = /^\d{10,20}$/;
const GTM_RE = /^GTM-[A-Z0-9]{4,}$/;
const GA4_RE = /^G-[A-Z0-9]{6,}$/;
const GOOGLE_ADS_RE = /^AW-\d{6,}$/;
const CLARITY_RE = /^[a-z0-9]{6,}$/;
const TIKTOK_RE = /^[A-Z0-9]{10,}$/;
const LINKEDIN_RE = /^\d{4,}$/;

function cleanId(value: string | null | undefined, uppercase = true): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return uppercase ? trimmed.toUpperCase() : trimmed.toLowerCase();
}

function cleanPixelId(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const digits = value.replace(/\D/g, "");
  return digits.length > 0 ? digits : null;
}

export async function ensureMarketingConfigRow(
  companyId: string,
): Promise<MarketingConfig> {
  const existing = await prisma.marketingConfig.findUnique({ where: { companyId } });
  if (existing) return existing;
  try {
    return await prisma.marketingConfig.create({ data: { companyId } });
  } catch {
    return prisma.marketingConfig.findUniqueOrThrow({ where: { companyId } });
  }
}

export function toMarketingConfigDTO(config: MarketingConfig): MarketingConfigDTO {
  return {
    metaPixelEnabled: config.metaPixelEnabled,
    metaPixelId: config.metaPixelId,
    metaCapiEnabled: config.metaCapiEnabled,
    capiTokenSet: Boolean(config.metaCapiAccessToken),
    gtmId: config.gtmId,
    ga4MeasurementId: config.ga4MeasurementId,
    googleAdsId: config.googleAdsId,
    clarityProjectId: config.clarityProjectId,
    tiktokPixelId: config.tiktokPixelId,
    linkedinPartnerId: config.linkedinPartnerId,
    requireConsent: config.requireConsent,
    campaignMinIntervalDays: config.campaignMinIntervalDays,
    attributionWindowDays: config.attributionWindowDays,
    lastValidatedAt: config.lastValidatedAt
      ? config.lastValidatedAt.toISOString()
      : null,
    updatedAt: config.updatedAt.toISOString(),
  };
}

export async function getMarketingConfig(
  companyId: string,
): Promise<MarketingConfigDTO> {
  return toMarketingConfigDTO(await ensureMarketingConfigRow(companyId));
}

function validationError(message: string): never {
  throw new ApiError(422, message, "INVALID_MARKETING_CONFIG");
}

export async function updateMarketingConfig(
  companyId: string,
  input: UpdateMarketingConfigInput,
): Promise<MarketingConfigDTO> {
  const current = await ensureMarketingConfigRow(companyId);

  const pixelId =
    input.metaPixelId !== undefined ? cleanPixelId(input.metaPixelId) : current.metaPixelId;
  if (pixelId && !PIXEL_RE.test(pixelId)) {
    validationError("Pixel ID inválido. Informe apenas os números do Pixel da Meta.");
  }

  const gtmId = input.gtmId !== undefined ? cleanId(input.gtmId) : current.gtmId;
  if (gtmId && !GTM_RE.test(gtmId)) {
    validationError("GTM ID inválido. Use o formato GTM-XXXXXXX.");
  }

  const ga4Id =
    input.ga4MeasurementId !== undefined
      ? cleanId(input.ga4MeasurementId)
      : current.ga4MeasurementId;
  if (ga4Id && !GA4_RE.test(ga4Id)) {
    validationError("Measurement ID do GA4 inválido. Use o formato G-XXXXXXXXXX.");
  }

  const googleAdsId =
    input.googleAdsId !== undefined ? cleanId(input.googleAdsId) : current.googleAdsId;
  if (googleAdsId && !GOOGLE_ADS_RE.test(googleAdsId)) {
    validationError("ID do Google Ads inválido. Use o formato AW-XXXXXXXXX.");
  }

  const clarityId =
    input.clarityProjectId !== undefined
      ? cleanId(input.clarityProjectId, false)
      : current.clarityProjectId;
  if (clarityId && !CLARITY_RE.test(clarityId)) {
    validationError("Project ID do Microsoft Clarity inválido.");
  }

  const tiktokId =
    input.tiktokPixelId !== undefined
      ? cleanId(input.tiktokPixelId)
      : current.tiktokPixelId;
  if (tiktokId && !TIKTOK_RE.test(tiktokId)) {
    validationError("TikTok Pixel ID inválido.");
  }

  const linkedinId =
    input.linkedinPartnerId !== undefined
      ? cleanId(input.linkedinPartnerId)
      : current.linkedinPartnerId;
  if (linkedinId && !LINKEDIN_RE.test(linkedinId)) {
    validationError("LinkedIn Partner ID inválido. Informe apenas números.");
  }

  const metaPixelEnabled = input.metaPixelEnabled ?? current.metaPixelEnabled;
  const metaCapiEnabled = input.metaCapiEnabled ?? current.metaCapiEnabled;
  if (metaPixelEnabled && !pixelId) {
    validationError("Informe o Pixel ID para ativar o Pixel da Meta.");
  }
  if (metaCapiEnabled && !pixelId) {
    validationError("Informe o Pixel ID para ativar a Meta Conversions API.");
  }

  let accessToken = current.metaCapiAccessToken;
  if (input.clearCapiToken) {
    accessToken = null;
  } else if (
    input.metaCapiAccessToken !== undefined &&
    input.metaCapiAccessToken.trim().length > 0
  ) {
    accessToken = input.metaCapiAccessToken.trim();
  }

  const updated = await prisma.marketingConfig.update({
    where: { companyId },
    data: {
      metaPixelEnabled,
      metaPixelId: pixelId,
      metaCapiEnabled,
      metaCapiAccessToken: accessToken,
      gtmId,
      ga4MeasurementId: ga4Id,
      googleAdsId,
      clarityProjectId: clarityId,
      tiktokPixelId: tiktokId,
      linkedinPartnerId: linkedinId,
      requireConsent: input.requireConsent ?? current.requireConsent,
      campaignMinIntervalDays:
        input.campaignMinIntervalDays ?? current.campaignMinIntervalDays,
      attributionWindowDays:
        input.attributionWindowDays ?? current.attributionWindowDays,
      lastValidatedAt: null,
    },
  });

  return toMarketingConfigDTO(updated);
}

function check(
  key: string,
  label: string,
  status: MarketingIntegrationCheck["status"],
  message: string,
): MarketingIntegrationCheck {
  return { key, label, status, message };
}

export function buildMarketingChecks(config: MarketingConfig): MarketingIntegrationCheck[] {
  const checks: MarketingIntegrationCheck[] = [];

  if (!config.metaPixelId) {
    checks.push(check("meta_pixel", "Meta Pixel", "not_configured", "Pixel ID não configurado."));
  } else if (!PIXEL_RE.test(config.metaPixelId)) {
    checks.push(check("meta_pixel", "Meta Pixel", "invalid", "Pixel ID em formato inválido."));
  } else if (!config.metaPixelEnabled) {
    checks.push(check("meta_pixel", "Meta Pixel", "disabled", "Pixel configurado, mas desativado."));
  } else {
    checks.push(check("meta_pixel", "Meta Pixel", "active", `Pixel ${config.metaPixelId} ativo no cardápio.`));
  }

  if (!config.metaCapiAccessToken && !config.metaCapiEnabled) {
    checks.push(check("meta_capi", "Meta Conversions API", "not_configured", "CAPI não configurada."));
  } else if (!config.metaPixelId || !PIXEL_RE.test(config.metaPixelId)) {
    checks.push(check("meta_capi", "Meta Conversions API", "invalid", "Configure um Pixel ID válido antes de usar a CAPI."));
  } else if (!config.metaCapiAccessToken) {
    checks.push(check("meta_capi", "Meta Conversions API", "invalid", "Access Token da CAPI não informado."));
  } else if (!config.metaCapiEnabled) {
    checks.push(check("meta_capi", "Meta Conversions API", "disabled", "Token configurado, mas CAPI desativada."));
  } else {
    checks.push(check("meta_capi", "Meta Conversions API", "active", "CAPI ativa com token configurado."));
  }

  if (!config.gtmId) {
    checks.push(check("gtm", "Google Tag Manager", "not_configured", "GTM ID não configurado."));
  } else if (!GTM_RE.test(config.gtmId)) {
    checks.push(check("gtm", "Google Tag Manager", "invalid", "GTM ID em formato inválido."));
  } else {
    checks.push(check("gtm", "Google Tag Manager", "configured", `Container ${config.gtmId} será carregado no cardápio.`));
  }

  if (!config.ga4MeasurementId) {
    checks.push(check("ga4", "Google Analytics 4", "not_configured", "Measurement ID não configurado."));
  } else if (!GA4_RE.test(config.ga4MeasurementId)) {
    checks.push(check("ga4", "Google Analytics 4", "invalid", "Measurement ID em formato inválido."));
  } else {
    checks.push(check("ga4", "Google Analytics 4", "configured", `GA4 ${config.ga4MeasurementId} será carregado no cardápio.`));
  }

  if (!config.googleAdsId) {
    checks.push(check("google_ads", "Google Ads", "not_configured", "ID do Google Ads não configurado (preparado para conversões futuras)."));
  } else if (!GOOGLE_ADS_RE.test(config.googleAdsId)) {
    checks.push(check("google_ads", "Google Ads", "invalid", "ID do Google Ads em formato inválido."));
  } else {
    checks.push(check("google_ads", "Google Ads", "configured", `Tag ${config.googleAdsId} preparada para conversões futuras.`));
  }

  if (!config.clarityProjectId) {
    checks.push(check("clarity", "Microsoft Clarity", "not_configured", "Project ID não configurado."));
  } else if (!CLARITY_RE.test(config.clarityProjectId)) {
    checks.push(check("clarity", "Microsoft Clarity", "invalid", "Project ID em formato inválido."));
  } else {
    checks.push(check("clarity", "Microsoft Clarity", "configured", `Clarity ${config.clarityProjectId} será carregado no cardápio.`));
  }

  checks.push(
    check(
      "tiktok",
      "TikTok Pixel",
      config.tiktokPixelId ? "configured" : "not_configured",
      config.tiktokPixelId
        ? "ID salvo; carregamento preparado para versões futuras."
        : "Integração preparada para o futuro.",
    ),
    check(
      "linkedin",
      "LinkedIn Insight Tag",
      config.linkedinPartnerId ? "configured" : "not_configured",
      config.linkedinPartnerId
        ? "ID salvo; carregamento preparado para versões futuras."
        : "Integração preparada para o futuro.",
    ),
    check(
      "consent",
      "Consentimento LGPD",
      "configured",
      config.requireConsent
        ? "O visitante verá o banner de cookies antes de qualquer script de rastreamento."
        : "As ferramentas de rastreamento carregam automaticamente.",
    ),
  );

  return checks;
}

export async function testMarketingIntegration(
  companyId: string,
): Promise<MarketingTestResultDTO> {
  const config = await ensureMarketingConfigRow(companyId);
  const checks = buildMarketingChecks(config);
  const testedAt = new Date();
  await prisma.marketingConfig.update({
    where: { companyId },
    data: { lastValidatedAt: testedAt },
  });
  return { testedAt: testedAt.toISOString(), checks };
}

export async function getPublicAnalyticsForCompany(
  companyId: string,
): Promise<PublicMenuAnalyticsDTO> {
  const config = await prisma.marketingConfig.findUnique({ where: { companyId } });
  if (!config) {
    return {
      metaPixel: { enabled: false, pixelId: null },
      capiEnabled: false,
      gtmId: null,
      ga4MeasurementId: null,
      googleAdsId: null,
      clarityProjectId: null,
      requireConsent: true,
    };
  }

  const pixelValid = Boolean(config.metaPixelId && PIXEL_RE.test(config.metaPixelId));
  return {
    metaPixel: {
      enabled: config.metaPixelEnabled && pixelValid,
      pixelId: config.metaPixelEnabled && pixelValid ? config.metaPixelId : null,
    },
    capiEnabled: Boolean(
      config.metaCapiEnabled && pixelValid && config.metaCapiAccessToken,
    ),
    gtmId: config.gtmId && GTM_RE.test(config.gtmId) ? config.gtmId : null,
    ga4MeasurementId:
      config.ga4MeasurementId && GA4_RE.test(config.ga4MeasurementId)
        ? config.ga4MeasurementId
        : null,
    googleAdsId:
      config.googleAdsId && GOOGLE_ADS_RE.test(config.googleAdsId)
        ? config.googleAdsId
        : null,
    clarityProjectId:
      config.clarityProjectId && CLARITY_RE.test(config.clarityProjectId)
        ? config.clarityProjectId
        : null,
    requireConsent: config.requireConsent,
  };
}
