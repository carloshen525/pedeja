import { randomUUID } from "node:crypto";
import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ApiError } from "@/lib/http";
import {
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_MB,
  PRODUCT_IMAGE_MIME_TYPES,
} from "@/lib/product-images";

const ALLOWED_MIME_TYPES = new Set<string>(PRODUCT_IMAGE_MIME_TYPES);
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);

const PRODUCTS_SUBDIR = "products";
const THUMBS_SUBDIR = "thumbs";
const MAIN_IMAGE_MAX_DIMENSION = 1200;
const THUMB_WIDTH = 480;
const THUMB_HEIGHT = 360;
const MAX_INPUT_PIXELS = 40_000_000;
const STORED_FILE_PATTERN = /^[A-Za-z0-9-]+\.webp$/;

type SharpMetadata = Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;

export interface StoredProductImage {
  imageUrl: string;
  mainPath: string;
  thumbPath: string;
}

export function getUploadRoot(): string {
  const configured = process.env.UPLOAD_DIR?.trim() || "uploads";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

function getProductsDir(): string {
  return path.join(getUploadRoot(), PRODUCTS_SUBDIR);
}

function getThumbsDir(): string {
  return path.join(getProductsDir(), THUMBS_SUBDIR);
}

async function unlinkIfExists(filePath: string): Promise<void> {
  try {
    await unlink(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error(`[products] Falha ao remover arquivo ${filePath}:`, error);
    }
  }
}

export async function removeStoredProductImagePaths(
  paths: string[],
): Promise<void> {
  await Promise.all(paths.map((filePath) => unlinkIfExists(filePath)));
}

export async function saveProductImage(file: File): Promise<StoredProductImage> {
  if (!file || file.size <= 0) {
    throw new ApiError(
      422,
      "O arquivo de imagem está vazio. Selecione outra imagem.",
      "EMPTY_IMAGE",
    );
  }

  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new ApiError(
      413,
      `A imagem deve ter no máximo ${MAX_PRODUCT_IMAGE_MB} MB.`,
      "IMAGE_TOO_LARGE",
    );
  }

  const declaredType = (file.type || "").toLowerCase();
  if (declaredType && !ALLOWED_MIME_TYPES.has(declaredType)) {
    throw new ApiError(
      422,
      "Formato inválido. Envie uma imagem JPG, JPEG, PNG ou WEBP.",
      "INVALID_IMAGE_TYPE",
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.byteLength === 0) {
    throw new ApiError(422, "O arquivo de imagem está vazio.", "EMPTY_IMAGE");
  }
  if (buffer.byteLength > MAX_PRODUCT_IMAGE_BYTES) {
    throw new ApiError(
      413,
      `A imagem deve ter no máximo ${MAX_PRODUCT_IMAGE_MB} MB.`,
      "IMAGE_TOO_LARGE",
    );
  }

  const sharpOptions = {
    failOn: "error" as const,
    limitInputPixels: MAX_INPUT_PIXELS,
  };

  let metadata: SharpMetadata;
  try {
    metadata = await sharp(buffer, sharpOptions).metadata();
  } catch {
    throw new ApiError(
      422,
      "Não foi possível ler a imagem. Verifique se o arquivo é uma imagem válida.",
      "INVALID_IMAGE",
    );
  }

  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
    throw new ApiError(
      422,
      "Formato inválido. Envie uma imagem JPG, JPEG, PNG ou WEBP.",
      "INVALID_IMAGE_TYPE",
    );
  }
  if (!metadata.width || !metadata.height) {
    throw new ApiError(
      422,
      "A imagem enviada não possui dimensões válidas.",
      "INVALID_IMAGE",
    );
  }

  const productsDir = getProductsDir();
  const thumbsDir = getThumbsDir();
  await mkdir(thumbsDir, { recursive: true });

  const fileName = `${randomUUID()}.webp`;
  const mainPath = path.join(productsDir, fileName);
  const thumbPath = path.join(thumbsDir, fileName);

  try {
    await sharp(buffer, sharpOptions)
      .rotate()
      .resize({
        width: MAIN_IMAGE_MAX_DIMENSION,
        height: MAIN_IMAGE_MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82, effort: 4 })
      .toFile(mainPath);

    await sharp(buffer, sharpOptions)
      .rotate()
      .resize({
        width: THUMB_WIDTH,
        height: THUMB_HEIGHT,
        fit: "cover",
        position: "centre",
      })
      .webp({ quality: 74, effort: 4 })
      .toFile(thumbPath);
  } catch (error) {
    await removeStoredProductImagePaths([mainPath, thumbPath]);
    console.error("[products] Falha ao processar imagem:", error);
    throw new ApiError(
      422,
      "Não foi possível processar a imagem. Tente outro arquivo.",
      "IMAGE_PROCESSING_FAILED",
    );
  }

  return {
    imageUrl: `/uploads/products/${fileName}`,
    mainPath,
    thumbPath,
  };
}

function extractStoredFileName(
  imageUrl: string | null | undefined,
): string | null {
  if (!imageUrl) return null;
  const match = /^\/uploads\/products\/([A-Za-z0-9-]+\.webp)$/.exec(imageUrl);
  return match ? match[1] : null;
}

export async function deleteProductImageFiles(
  imageUrl: string | null | undefined,
): Promise<void> {
  const fileName = extractStoredFileName(imageUrl);
  if (!fileName) return;

  await removeStoredProductImagePaths([
    path.join(getProductsDir(), fileName),
    path.join(getThumbsDir(), fileName),
  ]);
}

export function resolveStoredUploadPath(segments: string[]): string | null {
  if (
    Array.isArray(segments) &&
    segments.length === 2 &&
    (segments[0] === "companies" || segments[0] === "platform" || segments[0] === "menu")
  ) {
    const fileName = segments[1];
    if (!STORED_FILE_PATTERN.test(fileName)) return null;
    const baseDir = path.resolve(getUploadRoot(), segments[0]);
    const resolved = path.resolve(baseDir, fileName);
    return resolved.startsWith(`${baseDir}${path.sep}`) ? resolved : null;
  }

  return resolveStoredProductImagePath(segments);
}

export function resolveStoredProductImagePath(
  segments: string[],
): string | null {
  if (!Array.isArray(segments) || segments.length < 2 || segments.length > 3) {
    return null;
  }
  if (segments[0] !== PRODUCTS_SUBDIR) return null;

  const parts = segments.slice(1);
  let fileName: string;
  let baseDir: string;

  if (parts.length === 1) {
    fileName = parts[0];
    baseDir = getProductsDir();
  } else if (parts.length === 2 && parts[0] === THUMBS_SUBDIR) {
    fileName = parts[1];
    baseDir = getThumbsDir();
  } else {
    return null;
  }

  if (!STORED_FILE_PATTERN.test(fileName)) return null;

  const resolvedBase = path.resolve(baseDir);
  const resolved = path.resolve(resolvedBase, fileName);
  if (!resolved.startsWith(`${resolvedBase}${path.sep}`)) return null;

  return resolved;
}
