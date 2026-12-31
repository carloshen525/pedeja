import { Prisma } from "@prisma/client";
import { getCompanyBlockReason, type SubscriptionStatusValue, type CompanyStatusValue } from "@/lib/company";
import { ApiError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { buildProductThumbnailUrl } from "@/lib/product-images";
import { isValidSlug, slugify } from "@/lib/slug";
import {
  deleteBrandingImageFiles,
  removeStoredBrandingImage,
  saveBrandingImage,
  type BrandingFolder,
  type StoredBrandingImage,
} from "@/services/server/branding-images";
import {
  ensureMarketingConfigRow,
  getPublicAnalyticsForCompany,
} from "@/services/server/marketing";
import type {
  AdminMenuConfigResponse,
  MenuConfigCategoryDTO,
  MenuConfigDTO,
  PublicMenuCategoryDTO,
  PublicMenuProductDTO,
  PublicMenuResult,
  SocialLinksDTO,
} from "@/types/menu";

const menuInclude = Prisma.validator<Prisma.MenuConfigInclude>()({
  company: { select: { id: true, name: true, logoUrl: true } },
});

type MenuWithCompany = Prisma.MenuConfigGetPayload<{ include: typeof menuInclude }>;

function parseSocialLinks(value: Prisma.JsonValue | null): SocialLinksDTO {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  const text = (key: string): string | null =>
    typeof record[key] === "string" && record[key].trim().length > 0
      ? (record[key] as string).trim()
      : null;
  return {
    instagram: text("instagram"),
    facebook: text("facebook"),
    tiktok: text("tiktok"),
  };
}

export function normalizeWhatsapp(value: string | null | undefined): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  return digits.length > 0 ? digits : null;
}

function toMenuConfigDTO(menu: MenuWithCompany): MenuConfigDTO {
  return {
    id: menu.id,
    companyId: menu.companyId,
    companyName: menu.company.name,
    slug: menu.slug,
    logoUrl: menu.logoUrl,
    bannerUrl: menu.bannerUrl,
    faviconUrl: menu.faviconUrl,
    description: menu.description,
    whatsapp: menu.whatsapp,
    address: menu.address,
    openingHours: menu.openingHours,
    primaryColor: menu.primaryColor,
    secondaryColor: menu.secondaryColor,
    socialLinks: parseSocialLinks(menu.socialLinks),
    categoryOrder: menu.categoryOrder,
    active: menu.active,
    createdAt: menu.createdAt.toISOString(),
    updatedAt: menu.updatedAt.toISOString(),
  };
}

export async function generateUniqueSlug(
  baseValue: string,
  excludeCompanyId?: string,
): Promise<string> {
  const base = slugify(baseValue);
  let candidate = base;
  let suffix = 2;

  while (true) {
    const existing = await prisma.menuConfig.findFirst({
      where: {
        slug: candidate,
        ...(excludeCompanyId ? { companyId: { not: excludeCompanyId } } : {}),
      },
      select: { id: true },
    });
    if (!existing) return candidate;

    const suffixText = `-${suffix}`;
    candidate = `${base.slice(0, 60 - suffixText.length).replace(/-+$/g, "")}${suffixText}`;
    suffix += 1;
  }
}

export async function ensureMenuConfig(companyId: string): Promise<MenuWithCompany> {
  const existing = await prisma.menuConfig.findUnique({
    where: { companyId },
    include: menuInclude,
  });
  await ensureMarketingConfigRow(companyId);
  if (existing) return existing;

  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { id: true, name: true },
  });
  if (!company) {
    throw new ApiError(404, "Empresa não encontrada.", "COMPANY_NOT_FOUND");
  }

  const slug = await generateUniqueSlug(company.name);
  try {
    return await prisma.menuConfig.create({
      data: {
        companyId,
        slug,
        description: null,
        primaryColor: "#f97316",
        secondaryColor: "#f59e0b",
        active: true,
      },
      include: menuInclude,
    });
  } catch {
    return prisma.menuConfig.findUniqueOrThrow({
      where: { companyId },
      include: menuInclude,
    });
  }
}

export async function getAdminMenuConfig(
  companyId: string,
): Promise<AdminMenuConfigResponse> {
  const menu = await ensureMenuConfig(companyId);
  const categories = await prisma.category.findMany({
    where: { companyId },
    select: {
      id: true,
      name: true,
      _count: { select: { products: true } },
    },
    orderBy: { name: "asc" },
  });

  const map = new Map<string, MenuConfigCategoryDTO>(
    categories.map((category) => [
      category.id,
      {
        id: category.id,
        name: category.name,
        productCount: category._count.products,
      },
    ]),
  );

  const ordered: MenuConfigCategoryDTO[] = [];
  for (const categoryId of menu.categoryOrder) {
    const category = map.get(categoryId);
    if (category) {
      ordered.push(category);
      map.delete(categoryId);
    }
  }
  const remaining = Array.from(map.values()).sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR"),
  );

  return {
    config: toMenuConfigDTO(menu),
    categories: [...ordered, ...remaining],
    publicPath: `/cardapio/${menu.slug}`,
    companyLogoUrl: menu.company.logoUrl,
  };
}

export interface MenuImageFiles {
  logoFile?: File | null;
  bannerFile?: File | null;
  faviconFile?: File | null;
}

export interface UpdateMenuConfigData {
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
  removeLogo?: boolean;
  removeBanner?: boolean;
  removeFavicon?: boolean;
}

interface StoredImages {
  logo: StoredBrandingImage | null;
  banner: StoredBrandingImage | null;
  favicon: StoredBrandingImage | null;
}

export async function updateMenuConfig(
  companyId: string,
  input: UpdateMenuConfigData,
  files: MenuImageFiles = {},
): Promise<AdminMenuConfigResponse> {
  const current = await ensureMenuConfig(companyId);

  if (input.slug !== undefined) {
    const slug = input.slug.trim().toLowerCase();
    if (!isValidSlug(slug)) {
      throw new ApiError(
        422,
        "Slug inválido. Use apenas letras minúsculas, números e hífens (3 a 60 caracteres).",
        "INVALID_SLUG",
      );
    }
    if (slug !== current.slug) {
      const conflict = await prisma.menuConfig.findFirst({
        where: { slug, companyId: { not: companyId } },
        select: { id: true },
      });
      if (conflict) {
        throw new ApiError(
          409,
          "Este slug já está em uso por outra empresa. Escolha outro endereço.",
          "SLUG_IN_USE",
        );
      }
    }
  }

  if (input.categoryOrder !== undefined) {
    const validCategories = await prisma.category.findMany({
      where: { companyId, id: { in: input.categoryOrder } },
      select: { id: true },
    });
    const validIds = new Set(validCategories.map((category) => category.id));
    input.categoryOrder = input.categoryOrder.filter((id) => validIds.has(id));
  }

  const stored: StoredImages = { logo: null, banner: null, favicon: null };
  try {
    if (files.logoFile) {
      stored.logo = await saveBrandingImage(files.logoFile, "menu", 600);
    }
    if (files.bannerFile) {
      stored.banner = await saveBrandingImage(files.bannerFile, "menu", 1600);
    }
    if (files.faviconFile) {
      stored.favicon = await saveBrandingImage(files.faviconFile, "menu", 256);
    }
  } catch (error) {
    await Promise.all([
      removeStoredBrandingImage(stored.logo),
      removeStoredBrandingImage(stored.banner),
      removeStoredBrandingImage(stored.favicon),
    ]);
    throw error;
  }

  const data: Prisma.MenuConfigUncheckedUpdateInput = {};
  if (input.slug !== undefined) data.slug = input.slug.trim().toLowerCase();
  if (input.description !== undefined) data.description = input.description;
  if (input.whatsapp !== undefined) data.whatsapp = normalizeWhatsapp(input.whatsapp);
  if (input.address !== undefined) data.address = input.address;
  if (input.openingHours !== undefined) data.openingHours = input.openingHours;
  if (input.primaryColor !== undefined) data.primaryColor = input.primaryColor.toLowerCase();
  if (input.secondaryColor !== undefined) data.secondaryColor = input.secondaryColor.toLowerCase();
  if (input.active !== undefined) data.active = input.active;
  if (input.categoryOrder !== undefined) data.categoryOrder = input.categoryOrder;
  if (input.socialLinks !== undefined) {
    data.socialLinks = {
      instagram: input.socialLinks.instagram || null,
      facebook: input.socialLinks.facebook || null,
      tiktok: input.socialLinks.tiktok || null,
    } satisfies Prisma.InputJsonObject;
  }

  if (stored.logo) data.logoUrl = stored.logo.imageUrl;
  else if (input.removeLogo) data.logoUrl = null;

  if (stored.banner) data.bannerUrl = stored.banner.imageUrl;
  else if (input.removeBanner) data.bannerUrl = null;

  if (stored.favicon) data.faviconUrl = stored.favicon.imageUrl;
  else if (input.removeFavicon) data.faviconUrl = null;

  try {
    await prisma.menuConfig.update({ where: { companyId }, data });
  } catch (error) {
    await Promise.all([
      removeStoredBrandingImage(stored.logo),
      removeStoredBrandingImage(stored.banner),
      removeStoredBrandingImage(stored.favicon),
    ]);
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ApiError(
        409,
        "Este slug já está em uso por outra empresa. Escolha outro endereço.",
        "SLUG_IN_USE",
      );
    }
    throw error;
  }

  const nextLogoUrl =
    "logoUrl" in data ? (data.logoUrl as string | null) : current.logoUrl;
  const nextBannerUrl =
    "bannerUrl" in data ? (data.bannerUrl as string | null) : current.bannerUrl;
  const nextFaviconUrl =
    "faviconUrl" in data ? (data.faviconUrl as string | null) : current.faviconUrl;
  const oldImages: Array<[string | null, string | null]> = [
    [current.logoUrl, nextLogoUrl],
    [current.bannerUrl, nextBannerUrl],
    [current.faviconUrl, nextFaviconUrl],
  ];
  for (const [oldUrl, newUrl] of oldImages) {
    if (oldUrl && oldUrl !== newUrl) {
      await deleteBrandingImageFiles(oldUrl);
    }
  }

  return getAdminMenuConfig(companyId);
}

export async function getPublicMenuBySlug(
  slug: string,
  baseUrl: string,
): Promise<PublicMenuResult> {
  const menu = await prisma.menuConfig.findUnique({
    where: { slug: slug.trim().toLowerCase() },
    include: {
      company: {
        select: {
          id: true,
          name: true,
          logoUrl: true,
          status: true,
          subscriptionStatus: true,
          subscriptionEndDate: true,
        },
      },
    },
  });

  if (!menu) return { status: "not_found" };

  const blockReason = getCompanyBlockReason({
    status: menu.company.status as CompanyStatusValue,
    subscriptionStatus: menu.company.subscriptionStatus as SubscriptionStatusValue,
    subscriptionEndDate: menu.company.subscriptionEndDate,
  });

  if (!menu.active || blockReason) {
    return {
      status: "unavailable",
      companyName: menu.company.name,
      reason: blockReason ? "blocked" : "inactive",
    };
  }

  const [categories, products, analytics] = await Promise.all([
    prisma.category.findMany({
      where: { companyId: menu.companyId },
      select: { id: true, name: true },
    }),
    prisma.product.findMany({
      where: { companyId: menu.companyId },
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        imageUrl: true,
        active: true,
        isFeatured: true,
        isPromo: true,
        isBestSeller: true,
        isNew: true,
        categoryId: true,
      },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    }),
    getPublicAnalyticsForCompany(menu.companyId),
  ]);

  const productDtos: PublicMenuProductDTO[] = products.map((product) => {
    const category = categories.find((item) => item.id === product.categoryId);
    return {
      id: product.id,
      name: product.name,
      description: product.description,
      price: Number(product.price),
      imageUrl: product.imageUrl,
      thumbnailUrl: buildProductThumbnailUrl(product.imageUrl),
      active: product.active,
      isFeatured: product.isFeatured,
      isPromo: product.isPromo,
      isBestSeller: product.isBestSeller,
      isNew: product.isNew,
      categoryId: product.categoryId,
      categoryName: category?.name ?? "Outros",
    };
  });

  const categoryMap = new Map<string, PublicMenuCategoryDTO>(
    categories.map((category) => [
      category.id,
      { id: category.id, name: category.name, products: [] },
    ]),
  );
  for (const product of productDtos) {
    const category = categoryMap.get(product.categoryId);
    if (category) category.products.push(product);
  }

  const orderedCategories: PublicMenuCategoryDTO[] = [];
  for (const categoryId of menu.categoryOrder) {
    const category = categoryMap.get(categoryId);
    if (category && category.products.length > 0) {
      orderedCategories.push(category);
      categoryMap.delete(categoryId);
    }
  }
  const remaining = Array.from(categoryMap.values())
    .filter((category) => category.products.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  const highlights = productDtos.filter(
    (product) =>
      product.active &&
      (product.isFeatured || product.isPromo || product.isBestSeller || product.isNew),
  );

  return {
    status: "ok",
    menu: {
      slug: menu.slug,
      companyId: menu.companyId,
      companyName: menu.company.name,
      publicUrl: `${baseUrl.replace(/\/$/, "")}/cardapio/${menu.slug}`,
      logoUrl: menu.logoUrl ?? menu.company.logoUrl,
      bannerUrl: menu.bannerUrl,
      faviconUrl: menu.faviconUrl,
      description: menu.description,
      whatsapp: menu.whatsapp,
      address: menu.address,
      openingHours: menu.openingHours,
      primaryColor: menu.primaryColor,
      secondaryColor: menu.secondaryColor,
      socialLinks: parseSocialLinks(menu.socialLinks),
      categories: [...orderedCategories, ...remaining],
      highlights,
      analytics,
      updatedAt: menu.updatedAt.toISOString(),
    },
  };
}

export async function getMenuConfigForQr(companyId: string): Promise<{ slug: string; companyName: string }> {
  const menu = await ensureMenuConfig(companyId);
  return { slug: menu.slug, companyName: menu.company.name };
}

export async function getActiveMenuBySlugForTracking(slug: string) {
  const menu = await prisma.menuConfig.findUnique({
    where: { slug: slug.trim().toLowerCase() },
    include: {
      company: {
        select: {
          id: true,
          name: true,
          status: true,
          subscriptionStatus: true,
          subscriptionEndDate: true,
        },
      },
    },
  });
  if (!menu || !menu.active) return null;
  if (
    getCompanyBlockReason({
      status: menu.company.status as CompanyStatusValue,
      subscriptionStatus: menu.company.subscriptionStatus as SubscriptionStatusValue,
      subscriptionEndDate: menu.company.subscriptionEndDate,
    })
  ) {
    return null;
  }
  const marketingConfig = await prisma.marketingConfig.findUnique({
    where: { companyId: menu.companyId },
  });
  return { ...menu, marketingConfig };
}

export function imageFolderForMenu(): BrandingFolder {
  return "menu";
}
