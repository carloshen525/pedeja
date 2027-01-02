import {
  CAMPAIGN_VARIABLE_FALLBACKS,
  type CampaignSegmentValue,
} from "@/types/marketing-intelligent";

export function getMarketingTimezone(): string {
  const configured =
    process.env.MARKETING_TIMEZONE || process.env.TZ || "America/Sao_Paulo";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: configured }).format(new Date());
    return configured;
  } catch {
    return "America/Sao_Paulo";
  }
}

export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export function getZonedParts(
  date: Date,
  timeZone: string = getMarketingTimezone(),
): ZonedDateParts {
  const parts = getPartsFormatter(timeZone).formatToParts(date);
  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  const year = values.year ?? 1970;
  const month = values.month ?? 1;
  const day = values.day ?? 1;
  return {
    year,
    month,
    day,
    hour: values.hour ?? 0,
    minute: values.minute ?? 0,
    second: values.second ?? 0,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
  };
}

function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - date.getTime();
}

export function zonedDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string = getMarketingTimezone(),
): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const firstOffset = timeZoneOffsetMs(new Date(guess), timeZone);
  let timestamp = guess - firstOffset;
  const secondOffset = timeZoneOffsetMs(new Date(timestamp), timeZone);
  if (secondOffset !== firstOffset) {
    timestamp = guess - secondOffset;
  }
  return new Date(timestamp);
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatDateKeyInZone(
  date: Date,
  timeZone: string = getMarketingTimezone(),
): string {
  const parts = getZonedParts(date, timeZone);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function formatTimeInZone(
  date: Date,
  timeZone: string = getMarketingTimezone(),
): string {
  const parts = getZonedParts(date, timeZone);
  return `${pad2(parts.hour)}:${pad2(parts.minute)}`;
}

export function weekdayInZone(
  date: Date,
  timeZone: string = getMarketingTimezone(),
): number {
  return getZonedParts(date, timeZone).weekday;
}

export function parseTimeToMinutes(value: string): number {
  const [hoursRaw, minutesRaw] = value.split(":");
  const hours = Number(hoursRaw);
  const minutes = Number(minutesRaw);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return Math.max(0, Math.min(1439, hours * 60 + minutes));
}

export function parseDateKeyParts(
  dateKey: string,
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return dateKey;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(
    date.getUTCDate(),
  )}`;
}

export function weekdayOfDateKey(dateKey: string): number | null {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return null;
  return new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day),
  ).getUTCDay();
}

export function startOfDateKeyInZone(
  dateKey: string,
  timeZone: string = getMarketingTimezone(),
): Date | null {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return null;
  return zonedDateTimeToUtc(
    parts.year,
    parts.month,
    parts.day,
    0,
    0,
    timeZone,
  );
}

export function endOfDateKeyInZone(
  dateKey: string,
  timeZone: string = getMarketingTimezone(),
): Date | null {
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return null;
  return zonedDateTimeToUtc(
    parts.year,
    parts.month,
    parts.day,
    23,
    59,
    timeZone,
  );
}

export function dateKeyFromDbDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function dbDateFromDateKey(dateKey: string | null | undefined): Date | null {
  if (!dateKey) return null;
  const parts = parseDateKeyParts(dateKey);
  if (!parts) return null;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

export function normalizePhone(value: string | null | undefined): string {
  if (!value) return "";
  return value.replace(/\D/g, "");
}

export function phoneFromJid(jid: string | null | undefined): {
  phone: string;
  isGroup: boolean;
  isBroadcast: boolean;
} {
  if (!jid) return { phone: "", isGroup: false, isBroadcast: false };
  const [local, server] = jid.split("@");
  const domain = (server ?? "").toLowerCase();
  const isGroup = domain === "g.us";
  const isBroadcast =
    domain === "broadcast" || domain === "newsletter" || local === "status";
  const digits = (local ?? "").replace(/\D/g, "");
  return { phone: digits, isGroup, isBroadcast };
}

export interface DeviceInfo {
  device: string;
  os: string | null;
  browser: string | null;
}

export function parseDeviceInfo(userAgent: string | null | undefined): DeviceInfo {
  const ua = (userAgent ?? "").trim();
  if (!ua) return { device: "Desconhecido", os: null, browser: null };

  const isTablet = /ipad|tablet/i.test(ua);
  const isMobile = /mobi|android|iphone|ipod|windows phone/i.test(ua);
  const device = /bot|crawl|spider|slurp|preview/i.test(ua)
    ? "Bot"
    : isTablet
      ? "Tablet"
      : isMobile
        ? "Mobile"
        : "Desktop";

  let os: string | null = null;
  if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser: string | null = null;
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/chrome\/|crios/i.test(ua)) browser = "Chrome";
  else if (/firefox\/|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari\//i.test(ua)) browser = "Safari";
  else if (/whatsapp/i.test(ua)) browser = "WhatsApp";

  return { device, os, browser };
}

export function sourceFromReferrer(referrer: string | null | undefined): string {
  if (!referrer) return "direto";
  const lower = referrer.toLowerCase();
  if (lower.includes("whatsapp") || lower.includes("wa.me")) return "whatsapp";
  if (lower.includes("instagram")) return "instagram";
  if (lower.includes("facebook") || lower.includes("fb.")) return "facebook";
  if (lower.includes("google")) return "google";
  if (lower.includes("tiktok")) return "tiktok";
  try {
    return new URL(referrer).hostname.replace(/^www\./, "") || "direto";
  } catch {
    return "outro";
  }
}

export function buildTrackingUrl(
  baseUrl: string,
  path: string,
  campaignCode: string,
  cid?: string | null,
): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const params = new URLSearchParams({ campanha: campaignCode });
  if (cid) params.set("cid", cid);
  return `${cleanBase}${cleanPath}?${params.toString()}`;
}

export function buildShortTrackingPath(campaignCode: string, cid?: string | null): string {
  const params = cid ? `?cid=${encodeURIComponent(cid)}` : "";
  return `/r/${encodeURIComponent(campaignCode)}${params}`;
}

export function firstNameOf(name: string | null | undefined): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "";
  return trimmed.split(/\s+/)[0] ?? "";
}

export interface CampaignRenderContext {
  nome?: string | null;
  primeiro_nome?: string | null;
  empresa?: string | null;
  telefone?: string | null;
  data?: string | null;
  hora?: string | null;
  ultimo_pedido?: string | null;
  dias_sem_comprar?: string | number | null;
  valor_ultimo_pedido?: string | null;
  link?: string | null;
  [key: string]: string | number | null | undefined;
}

export function renderCampaignMessage(
  template: string,
  context: CampaignRenderContext,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, rawKey: string) => {
    const key = rawKey.toLowerCase();
    const rawValue = context[key];
    const value = rawValue === null || rawValue === undefined ? "" : String(rawValue).trim();
    if (value.length > 0) return value;
    if (key in CAMPAIGN_VARIABLE_FALLBACKS) return CAMPAIGN_VARIABLE_FALLBACKS[key];
    return "";
  });
}

export const SEGMENT_DEFAULTS: Record<
  CampaignSegmentValue,
  { inactiveDays: number; minOrders: number; minSpent: number; newDays: number }
> = {
  ALL: { inactiveDays: 30, minOrders: 3, minSpent: 300, newDays: 30 },
  INACTIVE: { inactiveDays: 30, minOrders: 3, minSpent: 300, newDays: 30 },
  FREQUENT: { inactiveDays: 30, minOrders: 3, minSpent: 300, newDays: 30 },
  VIP: { inactiveDays: 30, minOrders: 3, minSpent: 300, newDays: 30 },
  NO_PURCHASE_DAYS: { inactiveDays: 30, minOrders: 3, minSpent: 300, newDays: 30 },
  NEW: { inactiveDays: 30, minOrders: 3, minSpent: 300, newDays: 30 },
};

export function digitsOnlyToDisplayPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 13 && digits.startsWith("55")) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 12 && digits.startsWith("55")) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  return phone;
}
