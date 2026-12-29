import { NextResponse, type NextRequest } from "next/server";
import { parseSettingsFormData } from "@/lib/admin-form";
import { updateSettingsSchema } from "@/lib/admin-validations";
import { requireAdmin } from "@/lib/auth";
import { parseData, parseJson, withRoute } from "@/lib/http";
import {
  getPlatformSettings,
  updatePlatformSettings,
} from "@/services/server/platform-settings";

export const dynamic = "force-dynamic";

export const GET = withRoute(async () => {
  await requireAdmin();
  const settings = await getPlatformSettings();
  return NextResponse.json({ settings });
});

export const PATCH = withRoute(async (request: NextRequest) => {
  const admin = await requireAdmin();
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const { data, logoFile, removeLogo } = await parseSettingsFormData(request);
    const input = parseData(
      updateSettingsSchema,
      removeLogo ? { ...data, removeLogo: true } : data,
    );
    const settings = await updatePlatformSettings(input, {
      logoFile,
      actor: admin,
    });
    return NextResponse.json({ settings });
  }

  const input = await parseJson(request, updateSettingsSchema);
  const settings = await updatePlatformSettings(input, { actor: admin });
  return NextResponse.json({ settings });
});
