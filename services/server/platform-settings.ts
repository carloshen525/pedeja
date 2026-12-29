import { Prisma, type PlatformSetting } from "@prisma/client";
import { AUDIT_ACTIONS } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import {
  deleteBrandingImageFiles,
  removeStoredBrandingImage,
  saveBrandingImage,
  type StoredBrandingImage,
} from "@/services/server/branding-images";
import { logAudit, type AuditActor } from "@/services/server/audit";
import type { AdminSettingsDTO, PublicBrandingDTO } from "@/types/admin";

const PLATFORM_SETTINGS_ID = "platform";

const DEFAULT_SETTINGS = {
  platformName: "PedeJá",
  logoUrl: null as string | null,
  primaryColor: "#f97316",
  accentColor: "#f59e0b",
  generalInfo:
    "Plataforma de comandas em tempo real para padarias, lanchonetes e restaurantes.",
  supportEmail: "suporte@pedeja.local",
  supportPhone: null as string | null,
};

function toSettingsDTO(setting: PlatformSetting): AdminSettingsDTO {
  return {
    platformName: setting.platformName,
    logoUrl: setting.logoUrl,
    primaryColor: setting.primaryColor,
    accentColor: setting.accentColor,
    generalInfo: setting.generalInfo,
    supportEmail: setting.supportEmail,
    supportPhone: setting.supportPhone,
    updatedAt: setting.updatedAt.toISOString(),
  };
}

export async function getPlatformSettingsRow(): Promise<PlatformSetting> {
  const existing = await prisma.platformSetting.findUnique({
    where: { id: PLATFORM_SETTINGS_ID },
  });
  if (existing) return existing;

  return prisma.platformSetting.create({
    data: { id: PLATFORM_SETTINGS_ID, ...DEFAULT_SETTINGS },
  });
}

export async function getPlatformSettings(): Promise<AdminSettingsDTO> {
  return toSettingsDTO(await getPlatformSettingsRow());
}

export async function getPublicBranding(): Promise<PublicBrandingDTO> {
  const settings = await getPlatformSettingsRow();
  return {
    platformName: settings.platformName,
    logoUrl: settings.logoUrl,
    primaryColor: settings.primaryColor,
    accentColor: settings.accentColor,
    generalInfo: settings.generalInfo,
    supportEmail: settings.supportEmail,
    supportPhone: settings.supportPhone,
  };
}

export interface UpdatePlatformSettingsInput {
  platformName: string;
  primaryColor: string;
  accentColor: string;
  generalInfo?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  removeLogo?: boolean;
}

export interface UpdatePlatformSettingsOptions {
  logoFile?: File | null;
  actor: AuditActor;
}

export async function updatePlatformSettings(
  input: UpdatePlatformSettingsInput,
  options: UpdatePlatformSettingsOptions,
): Promise<AdminSettingsDTO> {
  const current = await getPlatformSettingsRow();

  let stored: StoredBrandingImage | null = null;
  if (options.logoFile) {
    stored = await saveBrandingImage(options.logoFile, "platform");
  }

  let nextLogoUrl = current.logoUrl;
  if (stored) {
    nextLogoUrl = stored.imageUrl;
  } else if (input.removeLogo) {
    nextLogoUrl = null;
  }

  try {
    const updated = await prisma.platformSetting.update({
      where: { id: PLATFORM_SETTINGS_ID },
      data: {
        platformName: input.platformName,
        primaryColor: input.primaryColor,
        accentColor: input.accentColor,
        generalInfo: input.generalInfo ?? null,
        supportEmail: input.supportEmail ?? null,
        supportPhone: input.supportPhone ?? null,
        logoUrl: nextLogoUrl,
      },
    });

    if (current.logoUrl && current.logoUrl !== nextLogoUrl) {
      await deleteBrandingImageFiles(current.logoUrl);
    }

    await logAudit({
      actor: options.actor,
      action: AUDIT_ACTIONS.SETTINGS_UPDATED,
      entityType: "platform_settings",
      entityId: PLATFORM_SETTINGS_ID,
      description: `Configurações da plataforma atualizadas (${updated.platformName}).`,
      metadata: {
        platformName: updated.platformName,
        primaryColor: updated.primaryColor,
        accentColor: updated.accentColor,
      } satisfies Prisma.InputJsonObject,
    });

    return toSettingsDTO(updated);
  } catch (error) {
    await removeStoredBrandingImage(stored);
    throw error;
  }
}
