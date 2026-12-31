export interface SocialLinksDTO {
  instagram?: string | null;
  facebook?: string | null;
  tiktok?: string | null;
}

export interface MenuConfigDTO {
  id: string;
  companyId: string;
  companyName: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  faviconUrl: string | null;
  description: string | null;
  whatsapp: string | null;
  address: string | null;
  openingHours: string | null;
  primaryColor: string;
  secondaryColor: string;
  socialLinks: SocialLinksDTO;
  categoryOrder: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MenuConfigCategoryDTO {
  id: string;
  name: string;
  productCount: number;
}

export interface AdminMenuConfigResponse {
  config: MenuConfigDTO;
  categories: MenuConfigCategoryDTO[];
  publicPath: string;
  companyLogoUrl: string | null;
}

export interface UpdateMenuConfigInput {
  slug?: string;
  description?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  openingHours?: string | null;
  primaryColor?: string;
  secondaryColor?: string;
  active?: boolean;
  categoryOrder?: string[];
  socialLinks?: SocialLinksDTO;
  logoFile?: File | null;
  bannerFile?: File | null;
  faviconFile?: File | null;
  removeLogo?: boolean;
  removeBanner?: boolean;
  removeFavicon?: boolean;
}

export interface PublicMenuProductDTO {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  active: boolean;
  isFeatured: boolean;
  isPromo: boolean;
  isBestSeller: boolean;
  isNew: boolean;
  categoryId: string;
  categoryName: string;
}

export interface PublicMenuCategoryDTO {
  id: string;
  name: string;
  products: PublicMenuProductDTO[];
}

export interface PublicMenuAnalyticsDTO {
  metaPixel: {
    enabled: boolean;
    pixelId: string | null;
  };
  capiEnabled: boolean;
  gtmId: string | null;
  ga4MeasurementId: string | null;
  googleAdsId: string | null;
  clarityProjectId: string | null;
  requireConsent: boolean;
}

export interface PublicMenuDTO {
  slug: string;
  companyId: string;
  companyName: string;
  publicUrl: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  faviconUrl: string | null;
  description: string | null;
  whatsapp: string | null;
  address: string | null;
  openingHours: string | null;
  primaryColor: string;
  secondaryColor: string;
  socialLinks: SocialLinksDTO;
  categories: PublicMenuCategoryDTO[];
  highlights: PublicMenuProductDTO[];
  analytics: PublicMenuAnalyticsDTO;
  updatedAt: string;
}

export type PublicMenuResult =
  | { status: "ok"; menu: PublicMenuDTO }
  | { status: "unavailable"; companyName: string | null; reason: "inactive" | "blocked" }
  | { status: "not_found" };
