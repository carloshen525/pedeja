export const WHATSAPP_INSTANCE_STATUSES = [
  "CONNECTED",
  "CONNECTING",
  "DISCONNECTED",
  "ERROR",
] as const;
export type WhatsAppInstanceStatusValue =
  (typeof WHATSAPP_INSTANCE_STATUSES)[number];

export const CAMPAIGN_STATUSES = [
  "DRAFT",
  "ACTIVE",
  "PAUSED",
  "FINISHED",
] as const;
export type CampaignStatusValue = (typeof CAMPAIGN_STATUSES)[number];

export const CAMPAIGN_SEGMENTS = [
  "ALL",
  "INACTIVE",
  "FREQUENT",
  "VIP",
  "NO_PURCHASE_DAYS",
  "NEW",
] as const;
export type CampaignSegmentValue = (typeof CAMPAIGN_SEGMENTS)[number];

export const CAMPAIGN_SEGMENT_LABELS: Record<CampaignSegmentValue, string> = {
  ALL: "Todos os clientes",
  INACTIVE: "Clientes inativos",
  FREQUENT: "Clientes frequentes",
  VIP: "Clientes VIP",
  NO_PURCHASE_DAYS: "Sem comprar há X dias",
  NEW: "Clientes novos",
};

export const CAMPAIGN_RECIPIENT_STATUSES = [
  "PENDING",
  "SCHEDULED",
  "SENDING",
  "SENT",
  "DELIVERED",
  "READ",
  "FAILED",
  "SKIPPED",
  "CANCELED",
] as const;
export type CampaignRecipientStatusValue =
  (typeof CAMPAIGN_RECIPIENT_STATUSES)[number];

export const CAMPAIGN_EVENT_TYPES = [
  "MESSAGE_SENT",
  "MESSAGE_DELIVERED",
  "MESSAGE_READ",
  "MESSAGE_FAILED",
  "MESSAGE_SKIPPED",
  "LINK_CLICK",
  "MENU_OPEN",
  "PRODUCT_VIEW",
  "MENU_ENGAGEMENT",
  "WHATSAPP_CLICK",
  "REPLY_RECEIVED",
  "ORDER_PLACED",
] as const;
export type CampaignEventTypeValue = (typeof CAMPAIGN_EVENT_TYPES)[number];

export const CAMPAIGN_VARIABLES = [
  { key: "{{nome}}", label: "Nome completo" },
  { key: "{{primeiro_nome}}", label: "Primeiro nome" },
  { key: "{{empresa}}", label: "Empresa" },
  { key: "{{telefone}}", label: "Telefone" },
  { key: "{{data}}", label: "Data" },
  { key: "{{hora}}", label: "Hora" },
  { key: "{{ultimo_pedido}}", label: "Último pedido" },
  { key: "{{dias_sem_comprar}}", label: "Dias sem comprar" },
  { key: "{{valor_ultimo_pedido}}", label: "Valor do último pedido" },
  { key: "{{link}}", label: "Link rastreável" },
] as const;

export const CAMPAIGN_VARIABLE_FALLBACKS: Record<string, string> = {
  nome: "Cliente",
  primeiro_nome: "Cliente",
  empresa: "Nossa loja",
  telefone: "",
  data: "",
  hora: "",
  ultimo_pedido: "ainda não registrado",
  dias_sem_comprar: "0",
  valor_ultimo_pedido: "0,00",
  link: "",
};

export interface WhatsAppInstanceDTO {
  id: string;
  name: string;
  instanceName: string;
  status: WhatsAppInstanceStatusValue;
  qrCode: string | null;
  phoneNumber: string | null;
  isDefault: boolean;
  serverUrlConfigured: boolean;
  apiKeySet: boolean;
  lastSyncAt: string | null;
  lastConnectedAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWhatsAppInstanceInput {
  name: string;
  serverUrl?: string | null;
  apiKey?: string;
  setDefault?: boolean;
}

export interface UpdateWhatsAppInstanceInput {
  name?: string;
  isDefault?: boolean;
}

export interface ContactDTO {
  id: string;
  name: string | null;
  pushName: string | null;
  phone: string;
  profilePictureUrl: string | null;
  isSaved: boolean;
  isGroup: boolean;
  fromWhatsApp: boolean;
  hasConversation: boolean;
  isCustomer: boolean;
  hasOrders: boolean;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string | null;
  lastOrderValue: number | null;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  lastMessageFromMe: boolean | null;
  trackingToken: string;
  customerId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContactsSummaryDTO {
  total: number;
  saved: number;
  unsaved: number;
  conversations: number;
  customers: number;
  withOrders: number;
}

export interface PaginationDTO {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ContactsListResponse {
  items: ContactDTO[];
  pagination: PaginationDTO;
  summary: ContactsSummaryDTO;
}

export interface WhatsAppMessageDTO {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  fromMe: boolean;
  messageType: string;
  content: string | null;
  status: string;
  evolutionMessageId: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  campaignId: string | null;
  createdAt: string;
}

export interface CampaignEventDTO {
  id: string;
  campaignId: string;
  campaignName?: string;
  type: CampaignEventTypeValue;
  source: string | null;
  device: string | null;
  referrer: string | null;
  url: string | null;
  value: number | null;
  orderId: string | null;
  metadata: Record<string, unknown> | null;
  contactId: string | null;
  contactName?: string | null;
  occurredAt: string;
}

export interface ContactDetailResponse {
  contact: ContactDTO;
  messages: WhatsAppMessageDTO[];
  events: CampaignEventDTO[];
}

export interface CampaignTemplateDTO {
  id: string;
  name: string;
  description: string | null;
  body: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignTemplateInput {
  name: string;
  description?: string | null;
  body: string;
  active?: boolean;
}

export interface CampaignDTO {
  id: string;
  companyId: string;
  name: string;
  description: string | null;
  status: CampaignStatusValue;
  trackingCode: string;
  templateId: string | null;
  templateName: string | null;
  messageBody: string;
  segment: CampaignSegmentValue;
  segmentRules: Record<string, unknown> | null;
  inactiveDays: number | null;
  startDate: string | null;
  endDate: string | null;
  startTime: string;
  endTime: string;
  weekdays: number[];
  dailyLimit: number;
  intervalMinSeconds: number;
  intervalMaxSeconds: number;
  minIntervalDays: number | null;
  instanceId: string | null;
  instanceName: string | null;
  linkPath: string | null;
  totalAudience: number;
  launchedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  trackingBaseUrl: string | null;
  trackingShortUrl: string | null;
  metrics?: CampaignMetricsDTO;
}

export interface CampaignMetricsDTO {
  totalRecipients: number;
  pending: number;
  scheduled: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  skipped: number;
  clicks: number;
  uniqueClicks: number;
  menuViews: number;
  uniqueMenuViews: number;
  productViews: number;
  conversationsStarted: number;
  replies: number;
  avgReplySeconds: number | null;
  orders: number;
  reactivatedCustomers: number;
  revenue: number;
  averageTicket: number;
  conversionRate: number;
  deliveryRate: number;
  clickRate: number;
  replyRate: number;
  revenuePerMessage: number;
  engagementSeconds: number;
}

export interface CampaignInput {
  name: string;
  description?: string | null;
  messageBody: string;
  templateId?: string | null;
  segment?: CampaignSegmentValue;
  segmentRules?: Record<string, unknown> | null;
  inactiveDays?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  startTime?: string;
  endTime?: string;
  weekdays?: number[];
  dailyLimit?: number;
  intervalMinSeconds?: number;
  intervalMaxSeconds?: number;
  minIntervalDays?: number | null;
  instanceId?: string | null;
  trackingCode?: string | null;
  linkPath?: string | null;
}

export interface CampaignRecipientDTO {
  id: string;
  contactId: string;
  contactName: string | null;
  phone: string;
  status: CampaignRecipientStatusValue;
  scheduledAt: string | null;
  sentAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  repliedAt: string | null;
  replyTimeSeconds: number | null;
  attempts: number;
  lastError: string | null;
  renderedMessage: string | null;
  trackingUrl: string | null;
}

export interface CampaignDetailResponse {
  campaign: CampaignDTO;
  metrics: CampaignMetricsDTO;
  funnel: Array<{ key: string; label: string; value: number }>;
  recipients: CampaignRecipientDTO[];
  recentEvents: CampaignEventDTO[];
  menuSlug: string | null;
}

export interface CampaignListResponse {
  items: CampaignDTO[];
  pagination: PaginationDTO;
}

export interface CampaignOverviewTotalsDTO {
  campaigns: number;
  activeCampaigns: number;
  sent: number;
  delivered: number;
  clicks: number;
  menuViews: number;
  conversationsStarted: number;
  orders: number;
  reactivatedCustomers: number;
  revenue: number;
  averageTicket: number;
  conversionRate: number;
  revenuePerMessage: number;
}

export interface ReportSeriesPointDTO {
  date: string;
  sent: number;
  clicks: number;
  conversions: number;
  revenue: number;
  reactivated: number;
  campaigns: number;
}

export interface CampaignReportDTO {
  from: string;
  to: string;
  series: ReportSeriesPointDTO[];
  totals: CampaignOverviewTotalsDTO;
}

export interface CampaignComparisonItemDTO {
  campaignId: string;
  name: string;
  status: CampaignStatusValue;
  metrics: CampaignMetricsDTO;
}

export interface CampaignComparisonDTO {
  from: string | null;
  to: string | null;
  items: CampaignComparisonItemDTO[];
  winners: {
    topRevenue: string | null;
    topConversion: string | null;
    topAccesses: string | null;
    topOrders: string | null;
    topReturn: string | null;
  };
}

export interface InsightMetricDTO {
  label: string;
  value: string;
  hint?: string;
}

export interface BestTimeInsightDTO {
  hour: number | null;
  label: string;
  rate: number;
  sample: number;
}

export interface BestWeekdayInsightDTO {
  weekday: number | null;
  label: string;
  rate: number;
  sample: number;
}

export interface TopCampaignInsightDTO {
  campaignId: string;
  name: string;
  conversionRate: number;
  revenue: number;
  sent: number;
  orders: number;
}

export interface TopMessageInsightDTO {
  campaignId: string;
  name: string;
  snippet: string;
  replyRate: number;
  conversionRate: number;
  replies: number;
  sent: number;
}

export interface TopProductInsightDTO {
  productId: string | null;
  productName: string;
  views: number;
  orders: number;
  quantity: number;
  revenue: number;
}

export interface PotentialCustomerInsightDTO {
  contactId: string;
  name: string | null;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  daysSinceLastOrder: number | null;
  score: number;
  reason: string;
}

export interface InsightsDTO {
  provider: "rules";
  generatedAt: string;
  bestHour: BestTimeInsightDTO;
  bestWeekday: BestWeekdayInsightDTO;
  topCampaignsByConversion: TopCampaignInsightDTO[];
  topMessages: TopMessageInsightDTO[];
  topViewedProducts: TopProductInsightDTO[];
  topSoldProducts: TopProductInsightDTO[];
  potentialCustomers: PotentialCustomerInsightDTO[];
  recommendations: string[];
}

export interface MarketingOverviewDTO {
  totals: CampaignOverviewTotalsDTO;
  campaignStatusCounts: Record<CampaignStatusValue, number>;
  contacts: ContactsSummaryDTO;
  instances: { total: number; connected: number };
  recentCampaigns: CampaignDTO[];
  series: ReportSeriesPointDTO[];
  insights: InsightsDTO;
}

export interface HistoryRowDTO {
  recipientId: string;
  campaignId: string;
  campaignName: string;
  contactId: string;
  contactName: string | null;
  phone: string;
  message: string | null;
  scheduledAt: string | null;
  sentAt: string | null;
  status: CampaignRecipientStatusValue;
  evolutionMessageId: string | null;
  instanceName: string | null;
  repliedAt: string | null;
  replyTimeSeconds: number | null;
  conversionOrders: number;
  conversionRevenue: number;
  lastError: string | null;
}

export interface HistoryListResponse {
  items: HistoryRowDTO[];
  pagination: PaginationDTO;
}

export interface TrackingAttributionDTO {
  campaignCode: string;
  campaignName: string;
  cid: string | null;
  contactName: string | null;
}

export interface WhatsAppSettingsDTO {
  campaignMinIntervalDays: number;
  attributionWindowDays: number;
}
