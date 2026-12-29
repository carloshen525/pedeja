export const MAX_PRODUCT_IMAGE_MB = 5;
export const MAX_PRODUCT_IMAGE_BYTES = MAX_PRODUCT_IMAGE_MB * 1024 * 1024;

export const PRODUCT_IMAGE_ACCEPT =
  ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";

export const PRODUCT_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export const PRODUCT_IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

export const PRODUCT_IMAGE_PLACEHOLDER = "/images/product-placeholder.svg";

export function buildProductThumbnailUrl(
  imageUrl: string | null | undefined,
): string | null {
  if (!imageUrl) return null;
  const match = /^\/uploads\/products\/([A-Za-z0-9._-]+)$/.exec(imageUrl);
  if (!match) return null;
  return `/uploads/products/thumbs/${match[1]}`;
}

export function hasAllowedProductImageExtension(fileName: string): boolean {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return (PRODUCT_IMAGE_EXTENSIONS as readonly string[]).includes(extension);
}
