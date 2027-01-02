export type MenuEventName =
  | "PageView"
  | "ViewContent"
  | "Search"
  | "Contact"
  | "GenerateLead";

export interface MarketingConfigDTO {
  metaPixelEnabled: boolean;
  metaPixelId: string | null;
  metaCapiEnabled: boolean;
  capiTokenSet: boolean;
  gtmId: string | null;
  ga4MeasurementId: string | null;
  googleAdsId: string | null;
  clarityProjectId: string | null;
  tiktokPixelId: string | null;
  linkedinPartnerId: string | null;
  requireConsent: boolean;
  campaignMinIntervalDays: number;
  attributionWindowDays: number;
  lastValidatedAt: string | null;
  updatedAt: string;
}

export interface UpdateMarketingConfigInput {
  metaPixelEnabled?: boolean;
  metaPixelId?: string | null;
  metaCapiEnabled?: boolean;
  metaCapiAccessToken?: string;
  clearCapiToken?: boolean;
  gtmId?: string | null;
  ga4MeasurementId?: string | null;
  googleAdsId?: string | null;
  clarityProjectId?: string | null;
  tiktokPixelId?: string | null;
  linkedinPartnerId?: string | null;
  requireConsent?: boolean;
  campaignMinIntervalDays?: number;
  attributionWindowDays?: number;
}

export type MarketingCheckStatus =
  | "active"
  | "configured"
  | "not_configured"
  | "invalid"
  | "disabled";

export interface MarketingIntegrationCheck {
  key: string;
  label: string;
  status: MarketingCheckStatus;
  message: string;
}

export interface MarketingTestResultDTO {
  testedAt: string;
  checks: MarketingIntegrationCheck[];
}

export interface MenuEventUserData {
  fbp?: string;
  fbc?: string;
}

export interface MenuEventPayload {
  eventName: MenuEventName;
  eventId: string;
  eventSourceUrl?: string;
  customData?: Record<string, unknown>;
  userData?: MenuEventUserData;
}
