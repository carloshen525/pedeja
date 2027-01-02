import type { WhatsAppInstance, WhatsAppInstanceStatus } from "@prisma/client";
import { ApiError } from "@/lib/http";
import { decryptSecret } from "@/lib/secret-crypto";

export interface EvolutionSendResult {
  messageId: string | null;
  raw: unknown;
}

export interface EvolutionConnectionResult {
  state: WhatsAppInstanceStatus;
  qrCode: string | null;
  pairingCode: string | null;
  phoneNumber: string | null;
}

export const EVOLUTION_WEBHOOK_EVENTS = [
  "MESSAGES_UPSERT",
  "MESSAGES_UPDATE",
  "SEND_MESSAGE",
  "CONTACTS_UPSERT",
  "CONTACTS_UPDATE",
  "CONNECTION_UPDATE",
  "QRCODE_UPDATED",
];

type EvolutionInstanceCredentials = Pick<
  WhatsAppInstance,
  "serverUrl" | "apiKey"
>;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function normalizeEvolutionStatus(
  value: unknown,
): WhatsAppInstanceStatus {
  const state = String(value ?? "").toLowerCase();
  if (["open", "connected", "connected_open", "online"].includes(state)) {
    return "CONNECTED";
  }
  if (["connecting", "pairing", "qrcode", "qr"].includes(state)) {
    return "CONNECTING";
  }
  if (["error", "failed"].includes(state)) {
    return "ERROR";
  }
  return "DISCONNECTED";
}

function normalizeQrCode(value: unknown): string | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  if (raw.startsWith("data:image")) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.length < 80) return null;
  return `data:image/png;base64,${raw}`;
}

export function extractEvolutionQrCode(data: unknown): string | null {
  const root = asRecord(data);
  const nestedQr = asRecord(root.qrcode);
  const dataNode = asRecord(root.data);
  const dataQr = asRecord(dataNode.qrcode);
  const candidates: unknown[] = [
    root.base64,
    root.qrCode,
    root.qrcode,
    nestedQr.base64,
    nestedQr.image,
    nestedQr.qrcode,
    dataNode.base64,
    dataQr.base64,
    dataQr.image,
  ];
  for (const candidate of candidates) {
    const normalized = normalizeQrCode(candidate);
    if (normalized) return normalized;
  }
  return null;
}

export function extractEvolutionPairingCode(data: unknown): string | null {
  const root = asRecord(data);
  const nestedQr = asRecord(root.qrcode);
  const dataNode = asRecord(root.data);
  const candidates = [
    root.pairingCode,
    root.pairing_code,
    root.code,
    nestedQr.pairingCode,
    nestedQr.code,
    dataNode.pairingCode,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0 && candidate.length < 80) {
      if (candidate.includes("=") || candidate.includes(":")) continue;
      return candidate.trim();
    }
  }
  return null;
}

export function extractEvolutionPhone(data: unknown): string | null {
  const root = asRecord(data);
  const instance = asRecord(root.instance);
  const dataNode = asRecord(root.data);
  const candidates = [
    root.wuid,
    root.ownerJid,
    root.owner,
    instance.wuid,
    instance.ownerJid,
    instance.owner,
    dataNode.wuid,
    dataNode.ownerJid,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.length > 0) {
      const digits = candidate.split("@")[0].replace(/\D/g, "");
      if (digits.length >= 8) return digits;
    }
  }
  return null;
}

export function extractEvolutionState(data: unknown): WhatsAppInstanceStatus | null {
  const root = asRecord(data);
  const instance = asRecord(root.instance);
  const dataNode = asRecord(root.data);
  const stateCandidates = [
    instance.state,
    root.state,
    root.status,
    instance.connectionStatus,
    dataNode.state,
    dataNode.status,
  ];
  for (const candidate of stateCandidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return normalizeEvolutionStatus(candidate);
    }
  }
  return null;
}

function extractEvolutionMessageId(data: unknown): string | null {
  const root = asRecord(data);
  const key = asRecord(root.key);
  const dataNode = asRecord(root.data);
  const dataKey = asRecord(dataNode.key);
  const candidates = [key.id, dataKey.id, root.id, dataNode.id, root.messageId];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return null;
}

function extractRecords(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  const root = asRecord(data);
  for (const key of ["records", "data", "contacts", "chats", "messages"]) {
    const value = root[key];
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") {
      const nested = asRecord(value);
      for (const nestedKey of ["records", "messages", "data"]) {
        if (Array.isArray(nested[nestedKey])) return nested[nestedKey] as unknown[];
      }
    }
  }
  return [];
}

export class EvolutionService {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.trim().replace(/\/+$/, "");
    this.apiKey = apiKey.trim();
  }

  static resolveCredentials(
    instance?: EvolutionInstanceCredentials | null,
  ): { baseUrl: string; apiKey: string } | null {
    const baseUrl = (
      instance?.serverUrl ||
      process.env.EVOLUTION_API_URL ||
      ""
    ).trim();
    const apiKey = (
      decryptSecret(instance?.apiKey) ||
      process.env.EVOLUTION_API_KEY ||
      ""
    ).trim();
    if (!baseUrl || !apiKey) return null;
    return { baseUrl, apiKey };
  }

  static forInstance(
    instance?: EvolutionInstanceCredentials | null,
  ): EvolutionService {
    const credentials = EvolutionService.resolveCredentials(instance);
    if (!credentials) {
      throw new ApiError(
        503,
        "Evolution API não configurada. Defina EVOLUTION_API_URL e EVOLUTION_API_KEY no servidor ou informe URL/API Key na instância.",
        "EVOLUTION_NOT_CONFIGURED",
      );
    }
    return new EvolutionService(credentials.baseUrl, credentials.apiKey);
  }

  static isConfigured(instance?: EvolutionInstanceCredentials | null): boolean {
    return Boolean(EvolutionService.resolveCredentials(instance));
  }

  private async request<T>(
    path: string,
    options: { method?: string; body?: unknown; timeoutMs?: number } = {},
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? 20000,
    );
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: options.method ?? "GET",
        headers: {
          "Content-Type": "application/json",
          apikey: this.apiKey,
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
        cache: "no-store",
      });
    } catch (error) {
      clearTimeout(timeout);
      const reason =
        error instanceof Error && error.name === "AbortError"
          ? "tempo limite excedido"
          : "não foi possível conectar ao servidor";
      throw new ApiError(
        502,
        `Falha ao comunicar com a Evolution API: ${reason}.`,
        "EVOLUTION_UNAVAILABLE",
      );
    } finally {
      clearTimeout(timeout);
    }

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }
    }

    if (!response.ok) {
      const root = asRecord(parsed);
      const detail =
        (typeof root.message === "string" && root.message) ||
        (typeof root.error === "string" && root.error) ||
        (typeof root.response === "string" && root.response) ||
        (Array.isArray(root.response) && root.response.join(", ")) ||
        (typeof parsed === "string" ? parsed.slice(0, 200) : "") ||
        `HTTP ${response.status}`;
      throw new ApiError(
        response.status === 404 ? 404 : 502,
        `Evolution API retornou erro (${response.status}): ${String(detail).slice(0, 300)}`,
        "EVOLUTION_API_ERROR",
      );
    }

    return parsed as T;
  }

  async createInstance(instanceName: string): Promise<unknown> {
    return this.request("/instance/create", {
      method: "POST",
      body: {
        instanceName,
        integration: "WHATSAPP-BAILEYS",
        qrcode: true,
        rejectCall: false,
        groupsIgnore: false,
        alwaysOnline: false,
        readMessages: false,
        syncFullHistory: false,
      },
    });
  }

  async connectInstance(instanceName: string): Promise<EvolutionConnectionResult> {
    const data = await this.request<unknown>(
      `/instance/connect/${encodeURIComponent(instanceName)}`,
    );
    return {
      state: extractEvolutionState(data) ?? "CONNECTING",
      qrCode: extractEvolutionQrCode(data),
      pairingCode: extractEvolutionPairingCode(data),
      phoneNumber: extractEvolutionPhone(data),
    };
  }

  async getConnectionState(instanceName: string): Promise<EvolutionConnectionResult> {
    const data = await this.request<unknown>(
      `/instance/connectionState/${encodeURIComponent(instanceName)}`,
    );
    return {
      state: extractEvolutionState(data) ?? "DISCONNECTED",
      qrCode: extractEvolutionQrCode(data),
      pairingCode: extractEvolutionPairingCode(data),
      phoneNumber: extractEvolutionPhone(data),
    };
  }

  async logoutInstance(instanceName: string): Promise<void> {
    await this.request(`/instance/logout/${encodeURIComponent(instanceName)}`, {
      method: "DELETE",
    });
  }

  async deleteInstance(instanceName: string): Promise<void> {
    await this.request(`/instance/delete/${encodeURIComponent(instanceName)}`, {
      method: "DELETE",
    });
  }

  async restartInstance(instanceName: string): Promise<void> {
    await this.request(`/instance/restart/${encodeURIComponent(instanceName)}`, {
      method: "POST",
    });
  }

  async setWebhook(instanceName: string, url: string): Promise<unknown> {
    return this.request(`/webhook/set/${encodeURIComponent(instanceName)}`, {
      method: "POST",
      body: {
        webhook: {
          enabled: true,
          url,
          byEvents: false,
          base64: true,
          events: EVOLUTION_WEBHOOK_EVENTS,
        },
      },
    });
  }

  async findContacts(instanceName: string): Promise<unknown[]> {
    const data = await this.request<unknown>(
      `/chat/findContacts/${encodeURIComponent(instanceName)}`,
      { method: "POST", body: {} },
    );
    return extractRecords(data);
  }

  async findChats(instanceName: string): Promise<unknown[]> {
    const data = await this.request<unknown>(
      `/chat/findChats/${encodeURIComponent(instanceName)}`,
      { method: "POST", body: {} },
    );
    return extractRecords(data);
  }

  async findMessages(
    instanceName: string,
    options: { remoteJid?: string; limit?: number } = {},
  ): Promise<unknown[]> {
    const data = await this.request<unknown>(
      `/chat/findMessages/${encodeURIComponent(instanceName)}`,
      {
        method: "POST",
        body: {
          where: options.remoteJid
            ? { key: { remoteJid: options.remoteJid } }
            : {},
          page: 1,
          offset: options.limit ?? 200,
        },
      },
    );
    return extractRecords(data);
  }

  async sendText(
    instanceName: string,
    number: string,
    text: string,
  ): Promise<EvolutionSendResult> {
    const data = await this.request<unknown>(
      `/message/sendText/${encodeURIComponent(instanceName)}`,
      {
        method: "POST",
        body: { number, text, delay: 0 },
      },
    );
    return { messageId: extractEvolutionMessageId(data), raw: data };
  }
}
