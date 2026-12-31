import { ApiError } from "@/lib/http";

export interface ParsedProductForm {
  data: Record<string, unknown>;
  imageFile: File | null;
  removeImage: boolean;
}

function parseBooleanField(value: FormDataEntryValue | null): boolean | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase();
  if (["true", "1", "on", "yes"].includes(normalized)) return true;
  if (["false", "0", "off", "no"].includes(normalized)) return false;
  return undefined;
}

export async function parseProductFormData(
  request: Request,
): Promise<ParsedProductForm> {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    throw new ApiError(
      400,
      "Não foi possível ler o formulário do produto.",
      "INVALID_FORM",
    );
  }

  const data: Record<string, unknown> = {};

  const name = formData.get("name");
  if (typeof name === "string") data.name = name;

  const code = formData.get("code");
  if (typeof code === "string") data.code = code;

  const description = formData.get("description");
  if (typeof description === "string") data.description = description;

  const price = formData.get("price");
  if (typeof price === "string" && price.trim() !== "") data.price = price;

  const categoryId = formData.get("categoryId");
  if (typeof categoryId === "string") data.categoryId = categoryId;

  const active = parseBooleanField(formData.get("active"));
  if (active !== undefined) data.active = active;

  for (const flag of ["isFeatured", "isPromo", "isBestSeller", "isNew"] as const) {
    const value = parseBooleanField(formData.get(flag));
    if (value !== undefined) data[flag] = value;
  }

  const removeImage = parseBooleanField(formData.get("removeImage")) === true;

  const rawImage = formData.get("image");
  let imageFile: File | null = null;
  if (
    rawImage instanceof File &&
    (rawImage.size > 0 || rawImage.name.length > 0)
  ) {
    imageFile = rawImage;
  }

  return { data, imageFile, removeImage };
}
