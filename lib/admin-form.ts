import { ApiError } from "@/lib/http";

export interface ParsedAdminForm {
  data: Record<string, unknown>;
  logoFile: File | null;
  removeLogo: boolean;
}

const COMPANY_FIELDS = [
  "name",
  "responsibleName",
  "email",
  "phone",
  "planId",
  "status",
  "subscriptionStatus",
  "subscriptionStartDate",
  "subscriptionEndDate",
  "adminUsername",
  "adminEmail",
  "adminPassword",
] as const;

const SETTINGS_FIELDS = [
  "platformName",
  "primaryColor",
  "accentColor",
  "generalInfo",
  "supportEmail",
  "supportPhone",
] as const;

function parseBoolean(value: FormDataEntryValue | null): boolean | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase();
  if (["true", "1", "on", "yes"].includes(normalized)) return true;
  if (["false", "0", "off", "no"].includes(normalized)) return false;
  return undefined;
}

async function readForm(request: Request): Promise<FormData> {
  try {
    return await request.formData();
  } catch {
    throw new ApiError(400, "Não foi possível ler o formulário.", "INVALID_FORM");
  }
}

function extractLogo(formData: FormData): File | null {
  const raw = formData.get("logo");
  if (
    raw instanceof File &&
    (raw.size > 0 || raw.name.length > 0)
  ) {
    return raw;
  }
  return null;
}

export async function parseCompanyFormData(
  request: Request,
): Promise<ParsedAdminForm> {
  const formData = await readForm(request);
  const data: Record<string, unknown> = {};

  for (const field of COMPANY_FIELDS) {
    const value = formData.get(field);
    if (typeof value === "string") data[field] = value;
  }

  return {
    data,
    logoFile: extractLogo(formData),
    removeLogo: parseBoolean(formData.get("removeLogo")) === true,
  };
}

export async function parseSettingsFormData(
  request: Request,
): Promise<ParsedAdminForm> {
  const formData = await readForm(request);
  const data: Record<string, unknown> = {};

  for (const field of SETTINGS_FIELDS) {
    const value = formData.get(field);
    if (typeof value === "string") data[field] = value;
  }

  return {
    data,
    logoFile: extractLogo(formData),
    removeLogo: parseBoolean(formData.get("removeLogo")) === true,
  };
}
