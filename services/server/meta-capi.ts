import { getActiveMenuBySlugForTracking } from "@/services/server/menu";
import type { MenuEventPayload } from "@/types/marketing";

const SUPPORTED_EVENTS = new Set([
  "PageView",
  "ViewContent",
  "Search",
  "Contact",
  "GenerateLead",
]);

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 3) return undefined;
  if (value === null) return null;
  if (typeof value === "string") return value.slice(0, 500);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value
      .slice(0, 50)
      .map((item) => sanitizeValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }
  if (typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>).slice(0, 50)) {
      const sanitized = sanitizeValue(item, depth + 1);
      if (sanitized !== undefined) output[key.slice(0, 60)] = sanitized;
    }
    return output;
  }
  return undefined;
}

function sanitizeCustomData(
  data: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const sanitized = sanitizeValue(data ?? {}, 0);
  return sanitized && typeof sanitized === "object" && !Array.isArray(sanitized)
    ? (sanitized as Record<string, unknown>)
    : {};
}

export interface SendMetaCapiInput {
  slug: string;
  payload: MenuEventPayload;
  baseUrl: string;
  clientIp?: string | null;
  userAgent?: string | null;
}

export interface SendMetaCapiResult {
  sent: boolean;
  reason?: string;
}

export async function sendMetaCapiEvent(
  input: SendMetaCapiInput,
): Promise<SendMetaCapiResult> {
  const menu = await getActiveMenuBySlugForTracking(input.slug);
  if (!menu) return { sent: false, reason: "menu_unavailable" };

  const config = menu.marketingConfig;
  if (
    !config ||
    !config.metaCapiEnabled ||
    !config.metaCapiAccessToken ||
    !config.metaPixelId ||
    !/^\d{10,20}$/.test(config.metaPixelId)
  ) {
    return { sent: false, reason: "capi_disabled" };
  }

  if (!SUPPORTED_EVENTS.has(input.payload.eventName)) {
    return { sent: false, reason: "event_not_supported" };
  }

  const version = process.env.META_GRAPH_API_VERSION || "v21.0";
  const eventSourceUrl = `${input.baseUrl.replace(/\/$/, "")}/cardapio/${menu.slug}`;

  const userData: Record<string, string> = {};
  if (input.clientIp) userData.client_ip_address = input.clientIp;
  if (input.userAgent) userData.client_user_agent = input.userAgent.slice(0, 500);
  if (input.payload.userData?.fbp) userData.fbp = input.payload.userData.fbp.slice(0, 200);
  if (input.payload.userData?.fbc) userData.fbc = input.payload.userData.fbc.slice(0, 200);

  const body = {
    data: [
      {
        event_name: input.payload.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: input.payload.eventId,
        event_source_url: eventSourceUrl,
        action_source: "website",
        user_data: userData,
        custom_data: sanitizeCustomData(input.payload.customData),
      },
    ],
    access_token: config.metaCapiAccessToken,
  };

  try {
    const response = await fetch(
      `https://graph.facebook.com/${version}/${config.metaPixelId}/events`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error(
        `[meta-capi] Falha ao enviar ${input.payload.eventName} (HTTP ${response.status}): ${detail.slice(0, 300)}`,
      );
      return { sent: false, reason: "meta_error" };
    }

    return { sent: true };
  } catch (error) {
    console.error("[meta-capi] Erro de rede ao enviar evento:", error);
    return { sent: false, reason: "network_error" };
  }
}
