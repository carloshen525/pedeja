import { ApiError } from "@/lib/http";

export interface ParsedMenuForm {
  data: Record<string, unknown>;
  logoFile: File | null;
  bannerFile: File | null;
  faviconFile: File | null;
}

function parseBool(value: FormDataEntryValue | null): boolean | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase();
  if (["true", "1", "on", "yes"].includes(normalized)) return true;
  if (["false", "0", "off", "no"].includes(normalized)) return false;
  return undefined;
}

function parseJsonField(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string" || value.trim().length === 0) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    throw new ApiError(400, "Dados do formulário inválidos.", "INVALID_FORM");
  }
}

function extractFile(formData: FormData, key: string): File | null {
  const raw = formData.get(key);
  if (raw instanceof File && (raw.size > 0 || raw.name.length > 0)) {
    return raw;
  }
  return null;
}

export async function parseMenuFormData(request: Request): Promise<ParsedMenuForm> {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    throw new ApiError(400, "Não foi possível ler o formulário do cardápio.", "INVALID_FORM");
  }

  const data: Record<string, unknown> = {};
  for (const field of [
    "slug",
    "description",
    "whatsapp",
    "address",
    "openingHours",
    "primaryColor",
    "secondaryColor",
  ] as const) {
    const value = formData.get(field);
    if (typeof value === "string") data[field] = value;
  }

  const active = parseBool(formData.get("active"));
  if (active !== undefined) data.active = active;

  for (const flag of ["removeLogo", "removeBanner", "removeFavicon"] as const) {
    if (parseBool(formData.get(flag)) === true) data[flag] = true;
  }

  const categoryOrder = parseJsonField(formData.get("categoryOrder"));
  if (categoryOrder !== undefined) data.categoryOrder = categoryOrder;

  const socialLinks = parseJsonField(formData.get("socialLinks"));
  if (socialLinks !== undefined) data.socialLinks = socialLinks;

  return {
    data,
    logoFile: extractFile(formData, "logo"),
    bannerFile: extractFile(formData, "banner"),
    faviconFile: extractFile(formData, "favicon"),
  };
}
