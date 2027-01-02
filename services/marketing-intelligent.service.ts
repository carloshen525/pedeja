import { apiRequest } from "@/services/api-client";
import type {
  CampaignComparisonDTO,
  CampaignDetailResponse,
  CampaignDTO,
  CampaignInput,
  CampaignListResponse,
  CampaignOverviewTotalsDTO,
  CampaignReportDTO,
  CampaignTemplateDTO,
  CampaignTemplateInput,
  ContactDetailResponse,
  ContactsListResponse,
  CreateWhatsAppInstanceInput,
  HistoryListResponse,
  InsightsDTO,
  MarketingOverviewDTO,
  UpdateWhatsAppInstanceInput,
  WhatsAppInstanceDTO,
} from "@/types/marketing-intelligent";

function queryString(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export interface WorkerTickSummary {
  campaignsChecked: number;
  processed: number;
  sent: number;
  failed: number;
  skipped: number;
  finishedCampaigns: number;
  errors: string[];
}

export const marketingIntelligentService = {
  async listInstances(): Promise<WhatsAppInstanceDTO[]> {
    const response = await apiRequest<{ instances: WhatsAppInstanceDTO[] }>(
      "/api/whatsapp/instances",
    );
    return response.instances;
  },

  async createInstance(input: CreateWhatsAppInstanceInput): Promise<WhatsAppInstanceDTO> {
    const response = await apiRequest<{ instance: WhatsAppInstanceDTO }>(
      "/api/whatsapp/instances",
      { method: "POST", body: input },
    );
    return response.instance;
  },

  async updateInstance(
    id: string,
    input: UpdateWhatsAppInstanceInput,
  ): Promise<WhatsAppInstanceDTO> {
    const response = await apiRequest<{ instance: WhatsAppInstanceDTO }>(
      `/api/whatsapp/instances/${id}`,
      { method: "PATCH", body: input },
    );
    return response.instance;
  },

  async deleteInstance(id: string): Promise<void> {
    await apiRequest(`/api/whatsapp/instances/${id}`, { method: "DELETE" });
  },

  async connectInstance(id: string): Promise<WhatsAppInstanceDTO> {
    const response = await apiRequest<{ instance: WhatsAppInstanceDTO }>(
      `/api/whatsapp/instances/${id}/connect`,
      { method: "POST" },
    );
    return response.instance;
  },

  async disconnectInstance(id: string): Promise<WhatsAppInstanceDTO> {
    const response = await apiRequest<{ instance: WhatsAppInstanceDTO }>(
      `/api/whatsapp/instances/${id}/disconnect`,
      { method: "POST" },
    );
    return response.instance;
  },

  async reconnectInstance(id: string): Promise<WhatsAppInstanceDTO> {
    const response = await apiRequest<{ instance: WhatsAppInstanceDTO }>(
      `/api/whatsapp/instances/${id}/reconnect`,
      { method: "POST" },
    );
    return response.instance;
  },

  async refreshInstanceStatus(id: string): Promise<WhatsAppInstanceDTO> {
    const response = await apiRequest<{ instance: WhatsAppInstanceDTO }>(
      `/api/whatsapp/instances/${id}/status`,
    );
    return response.instance;
  },

  async syncInstance(id: string): Promise<{
    summary: {
      contactsSynced: number;
      chatsSynced: number;
      messagesSynced: number;
      customersSynced: number;
      contactsUpdated: number;
    };
    instances: WhatsAppInstanceDTO[];
  }> {
    return apiRequest(`/api/whatsapp/instances/${id}/sync`, { method: "POST" });
  },

  async listContacts(params: {
    page?: number;
    pageSize?: number;
    search?: string;
    source?: string;
  } = {}): Promise<ContactsListResponse> {
    return apiRequest<ContactsListResponse>(
      `/api/marketing/contacts${queryString(params)}`,
    );
  },

  async syncContacts(): Promise<{
    local: { customersSynced: number; contactsUpdated: number };
    instances: Array<{
      id: string;
      name: string;
      ok: boolean;
      error?: string;
      contactsSynced?: number;
      chatsSynced?: number;
      messagesSynced?: number;
    }>;
    summary: ContactsListResponse["summary"];
  }> {
    return apiRequest("/api/marketing/contacts/sync", { method: "POST" });
  },

  async getContact(id: string): Promise<ContactDetailResponse> {
    return apiRequest<ContactDetailResponse>(`/api/marketing/contacts/${id}`);
  },

  async listTemplates(): Promise<CampaignTemplateDTO[]> {
    const response = await apiRequest<{ templates: CampaignTemplateDTO[] }>(
      "/api/marketing/templates",
    );
    return response.templates;
  },

  async createTemplate(input: CampaignTemplateInput): Promise<CampaignTemplateDTO> {
    const response = await apiRequest<{ template: CampaignTemplateDTO }>(
      "/api/marketing/templates",
      { method: "POST", body: input },
    );
    return response.template;
  },

  async updateTemplate(
    id: string,
    input: Partial<CampaignTemplateInput>,
  ): Promise<CampaignTemplateDTO> {
    const response = await apiRequest<{ template: CampaignTemplateDTO }>(
      `/api/marketing/templates/${id}`,
      { method: "PATCH", body: input },
    );
    return response.template;
  },

  async deleteTemplate(id: string): Promise<void> {
    await apiRequest(`/api/marketing/templates/${id}`, { method: "DELETE" });
  },

  async listCampaigns(params: {
    page?: number;
    pageSize?: number;
    status?: string;
    search?: string;
  } = {}): Promise<CampaignListResponse> {
    return apiRequest<CampaignListResponse>(
      `/api/marketing/campaigns${queryString(params)}`,
    );
  },

  async createCampaign(input: CampaignInput): Promise<CampaignDTO> {
    const response = await apiRequest<{ campaign: CampaignDTO }>(
      "/api/marketing/campaigns",
      { method: "POST", body: input },
    );
    return response.campaign;
  },

  async getCampaign(id: string): Promise<CampaignDetailResponse> {
    return apiRequest<CampaignDetailResponse>(`/api/marketing/campaigns/${id}`);
  },

  async updateCampaign(id: string, input: Partial<CampaignInput>): Promise<CampaignDTO> {
    const response = await apiRequest<{ campaign: CampaignDTO }>(
      `/api/marketing/campaigns/${id}`,
      { method: "PATCH", body: input },
    );
    return response.campaign;
  },

  async deleteCampaign(id: string): Promise<void> {
    await apiRequest(`/api/marketing/campaigns/${id}`, { method: "DELETE" });
  },

  async duplicateCampaign(id: string): Promise<CampaignDTO> {
    const response = await apiRequest<{ campaign: CampaignDTO }>(
      `/api/marketing/campaigns/${id}/duplicate`,
      { method: "POST" },
    );
    return response.campaign;
  },

  async pauseCampaign(id: string): Promise<CampaignDTO> {
    const response = await apiRequest<{ campaign: CampaignDTO }>(
      `/api/marketing/campaigns/${id}/pause`,
      { method: "POST" },
    );
    return response.campaign;
  },

  async activateCampaign(id: string): Promise<CampaignDTO> {
    const response = await apiRequest<{ campaign: CampaignDTO }>(
      `/api/marketing/campaigns/${id}/activate`,
      { method: "POST" },
    );
    return response.campaign;
  },

  async finishCampaign(id: string): Promise<CampaignDTO> {
    const response = await apiRequest<{ campaign: CampaignDTO }>(
      `/api/marketing/campaigns/${id}/finish`,
      { method: "POST" },
    );
    return response.campaign;
  },

  async tickWorker(input: { campaignId?: string; batchSize?: number } = {}): Promise<WorkerTickSummary> {
    const response = await apiRequest<{ summary: WorkerTickSummary }>(
      "/api/marketing/worker/tick",
      { method: "POST", body: input },
    );
    return response.summary;
  },

  async getOverview(): Promise<MarketingOverviewDTO> {
    const response = await apiRequest<{ overview: MarketingOverviewDTO }>(
      "/api/marketing/overview",
    );
    return response.overview;
  },

  async getInsights(): Promise<InsightsDTO> {
    const response = await apiRequest<{ insights: InsightsDTO }>(
      "/api/marketing/insights",
    );
    return response.insights;
  },

  async getComparison(params: { from?: string; to?: string } = {}): Promise<CampaignComparisonDTO> {
    return apiRequest<CampaignComparisonDTO>(
      `/api/marketing/comparison${queryString(params)}`,
    );
  },

  async getReport(params: { from?: string; to?: string } = {}): Promise<CampaignReportDTO> {
    const response = await apiRequest<{ report: CampaignReportDTO }>(
      `/api/marketing/reports${queryString(params)}`,
    );
    return response.report;
  },

  async getHistory(params: {
    page?: number;
    pageSize?: number;
    campaignId?: string;
    status?: string;
    search?: string;
  } = {}): Promise<HistoryListResponse> {
    return apiRequest<HistoryListResponse>(
      `/api/marketing/history${queryString(params)}`,
    );
  },
};

export type { CampaignOverviewTotalsDTO };
