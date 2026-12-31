import { apiRequest } from "@/services/api-client";
import type {
  AdminMenuConfigResponse,
  UpdateMenuConfigInput,
} from "@/types/menu";
import type {
  MarketingConfigDTO,
  MarketingTestResultDTO,
  UpdateMarketingConfigInput,
} from "@/types/marketing";

function buildMenuFormData(input: UpdateMenuConfigInput): FormData {
  const formData = new FormData();

  const stringFields: Array<[string, string | null | undefined]> = [
    ["slug", input.slug],
    ["description", input.description],
    ["whatsapp", input.whatsapp],
    ["address", input.address],
    ["openingHours", input.openingHours],
    ["primaryColor", input.primaryColor],
    ["secondaryColor", input.secondaryColor],
  ];
  for (const [key, value] of stringFields) {
    if (value !== undefined) formData.append(key, value ?? "");
  }
  if (input.active !== undefined) formData.append("active", String(input.active));
  if (input.categoryOrder !== undefined) {
    formData.append("categoryOrder", JSON.stringify(input.categoryOrder));
  }
  if (input.socialLinks !== undefined) {
    formData.append("socialLinks", JSON.stringify(input.socialLinks));
  }
  for (const flag of ["removeLogo", "removeBanner", "removeFavicon"] as const) {
    if (input[flag]) formData.append(flag, "true");
  }
  if (input.logoFile) formData.append("logo", input.logoFile);
  if (input.bannerFile) formData.append("banner", input.bannerFile);
  if (input.faviconFile) formData.append("favicon", input.faviconFile);

  return formData;
}

export const menuService = {
  getConfig(): Promise<AdminMenuConfigResponse> {
    return apiRequest<AdminMenuConfigResponse>("/api/menu/config");
  },

  updateConfig(input: UpdateMenuConfigInput): Promise<AdminMenuConfigResponse> {
    return apiRequest<AdminMenuConfigResponse>("/api/menu/config", {
      method: "PATCH",
      body: buildMenuFormData(input),
    });
  },

  qrCodeUrl(format: "png" | "svg", cacheKey: number, download = false): string {
    const params = new URLSearchParams({
      format,
      t: String(cacheKey),
    });
    if (download) params.set("download", "1");
    return `/api/menu/qrcode?${params.toString()}`;
  },
};

export const marketingService = {
  async getConfig(): Promise<MarketingConfigDTO> {
    const response = await apiRequest<{ config: MarketingConfigDTO }>(
      "/api/marketing/config",
    );
    return response.config;
  },

  async updateConfig(
    input: UpdateMarketingConfigInput,
  ): Promise<MarketingConfigDTO> {
    const response = await apiRequest<{ config: MarketingConfigDTO }>(
      "/api/marketing/config",
      { method: "PATCH", body: input },
    );
    return response.config;
  },

  async testIntegration(): Promise<{
    result: MarketingTestResultDTO;
    config: MarketingConfigDTO;
  }> {
    return apiRequest<{
      result: MarketingTestResultDTO;
      config: MarketingConfigDTO;
    }>("/api/marketing/test", { method: "POST" });
  },
};
