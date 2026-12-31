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
import { getUploadRoot } from "@/services/server/product-images";

const ALLOWED_MIME_TYPES = new Set<string>(PRODUCT_IMAGE_MIME_TYPES);
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);
const MAX_LOGO_DIMENSION = 600;
const MAX_INPUT_PIXELS = 40_000_000;

export type BrandingFolder = "companies" | "platform" | "menu";

export interface StoredBrandingImage {
  imageUrl: string;
  filePath: string;
}

type SharpMetadata = Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;

export async function saveBrandingImage(
  file: File,
  folder: BrandingFolder,
  maxDimension: number = MAX_LOGO_DIMENSION,
): Promise<StoredBrandingImage> {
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

  const folderDir = path.join(getUploadRoot(), folder);
  await mkdir(folderDir, { recursive: true });

  const fileName = `${randomUUID()}.webp`;
  const filePath = path.join(folderDir, fileName);

  try {
    await sharp(buffer, sharpOptions)
      .rotate()
      .resize({
        width: maxDimension,
        height: maxDimension,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 86, effort: 4 })
      .toFile(filePath);
  } catch (error) {
    await unlink(filePath).catch(() => undefined);
    console.error("[branding] Falha ao processar imagem:", error);
    throw new ApiError(
      422,
      "Não foi possível processar a imagem. Tente outro arquivo.",
      "IMAGE_PROCESSING_FAILED",
    );
  }

  return { imageUrl: `/uploads/${folder}/${fileName}`, filePath };
}

export async function deleteBrandingImageFiles(
  imageUrl: string | null | undefined,
): Promise<void> {
  if (!imageUrl) return;
  const match = /^\/uploads\/(companies|platform|menu)\/([A-Za-z0-9-]+\.webp)$/.exec(
    imageUrl,
  );
  if (!match) return;

  const filePath = path.join(getUploadRoot(), match[1], match[2]);
  try {
    await unlink(filePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error(`[branding] Falha ao remover arquivo ${filePath}:`, error);
    }
  }
}

export async function removeStoredBrandingImage(
  stored: StoredBrandingImage | null,
): Promise<void> {
  if (!stored) return;
  await unlink(stored.filePath).catch(() => undefined);
}
