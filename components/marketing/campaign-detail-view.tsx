"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Clock,
  Copy,
  Link2,
  Loader2,
  MessageCircle,
  MousePointerClick,
  Pause,
  Play,
  RefreshCw,
  Send,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { MarketingTabs } from "@/components/marketing/marketing-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatCurrency,
  formatDateTime,
  formatNumber,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import type {
  CampaignDetailResponse,
  CampaignEventTypeValue,
  CampaignStatusValue,
} from "@/types/marketing-intelligent";

const STATUS_META: Record<CampaignStatusValue, { label: string; className: string }> = {
  DRAFT: {
    label: "Rascunho",
    className:
      "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  ACTIVE: {
    label: "Ativa",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  PAUSED: {
    label: "Pausada",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  },
  FINISHED: {
    label: "Finalizada",
    className:
      "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
  },
};

const RECIPIENT_STATUS: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Pendente", className: "bg-muted text-muted-foreground" },
  SCHEDULED: {
    label: "Agendada",
    className: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
  },
  SENDING: {
    label: "Enviando",
    className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  },
  SENT: {
    label: "Enviada",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  DELIVERED: {
    label: "Entregue",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  READ: {
    label: "Lida",
    className: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300",
  },
  FAILED: {
    label: "Falhou",
    className: "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
  },
  SKIPPED: {
    label: "Ignorada",
    className: "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  CANCELED: {
    label: "Cancelada",
    className: "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
};

const EVENT_LABELS: Record<CampaignEventTypeValue, string> = {
  MESSAGE_SENT: "Mensagem enviada",
  MESSAGE_DELIVERED: "Mensagem entregue",
  MESSAGE_READ: "Mensagem lida",
  MESSAGE_FAILED: "Falha no envio",
  MESSAGE_SKIPPED: "Envio ignorado",
  LINK_CLICK: "Clique no link",
  MENU_OPEN: "Cardápio aberto",
  PRODUCT_VIEW: "Produto visualizado",
  MENU_ENGAGEMENT: "Tempo no cardápio",
  WHATSAPP_CLICK: "Clique no WhatsApp",
  REPLY_RECEIVED: "Cliente respondeu",
  ORDER_PLACED: "Pedido realizado",
};

const SEGMENT_LABELS: Record<string, string> = {
  ALL: "Todos os clientes",
  INACTIVE: "Clientes inativos",
  FREQUENT: "Clientes frequentes",
  VIP: "Clientes VIP",
  NO_PURCHASE_DAYS: "Sem comprar há X dias",
  NEW: "Clientes novos",
};

function formatDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}min ${seconds % 60}s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${minutes}min`;
}

function eventDetail(event: CampaignDetailResponse["recentEvents"][number]): string {
  const metadata = event.metadata ?? {};
  switch (event.type) {
    case "PRODUCT_VIEW":
      return typeof metadata.productName === "string" ? metadata.productName : "";
    case "MENU_ENGAGEMENT":
      return typeof metadata.durationSeconds === "number"
        ? `${formatDuration(Math.round(metadata.durationSeconds))} de permanência`
        : "";
    case "ORDER_PLACED":
      return `${formatCurrency(event.value ?? 0)}${metadata.reactivated === true ? " · cliente reativado" : ""}`;
    case "REPLY_RECEIVED":
      return typeof metadata.preview === "string" ? metadata.preview.slice(0, 80) : "";
    case "MESSAGE_FAILED":
      return typeof metadata.error === "string" ? metadata.error.slice(0, 100) : "";
    case "MESSAGE_SKIPPED":
      return typeof metadata.reason === "string" ? metadata.reason : "";
    default:
      return event.source ?? "";
  }
}

interface CampaignDetailViewProps {
  campaignId: string;
}

export function CampaignDetailView({ campaignId }: CampaignDetailViewProps) {
  const [data, setData] = useState<CampaignDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await marketingIntelligentService.getCampaign(campaignId));
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar a campanha.",
      );
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runAction(
    action: () => Promise<unknown>,
    successMessage: string,
  ) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      toast.success(successMessage);
      await load();
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível concluir a ação.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copiado.`);
    } catch {
      toast.error("Não foi possível copiar.");
    }
  }

  const funnelMax = useMemo(() => {
    if (!data) return 1;
    return Math.max(1, ...data.funnel.map((item) => item.value));
  }, [data]);

  if (loading && !data) {
    return (
      <PageContainer>
        <MarketingTabs />
        <Skeleton className="h-10 w-72" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-6 h-72 rounded-2xl" />
      </PageContainer>
    );
  }

  if (error || !data) {
    return (
      <PageContainer>
        <MarketingTabs />
        <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <CircleAlert className="h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 text-xl font-bold">Campanha não encontrada</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {error ?? "Tente novamente em instantes."}
          </p>
          <div className="mt-5 flex gap-2">
            <Button asChild variant="outline">
              <Link href="/marketing/campanhas">
                <ArrowLeft />
                Voltar para campanhas
              </Link>
            </Button>
            <Button type="button" variant="outline" onClick={() => void load()}>
              <RefreshCw />
              Tentar novamente
            </Button>
          </div>
        </div>
      </PageContainer>
    );
  }

  const { campaign, metrics, funnel, recipients, recentEvents } = data;
  const meta = STATUS_META[campaign.status];

  const kpis = [
    {
      label: "Mensagens enviadas",
      value: formatNumber(metrics.sent),
      helper: `${formatNumber(metrics.scheduled)} agendadas · ${formatNumber(metrics.failed)} falhas`,
      icon: Send,
      accent: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    },
    {
      label: "Mensagens entregues",
      value: formatNumber(metrics.delivered),
      helper: `${metrics.deliveryRate}% de entrega · ${formatNumber(metrics.read)} lidas`,
      icon: CheckCircle2,
      accent: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Cliques no link",
      value: formatNumber(metrics.clicks),
      helper: `${formatNumber(metrics.uniqueClicks)} pessoas únicas · ${metrics.clickRate}%`,
      icon: MousePointerClick,
      accent: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
    },
    {
      label: "Visualizações do cardápio",
      value: formatNumber(metrics.menuViews),
      helper: `${formatNumber(metrics.productViews)} produtos visualizados`,
      icon: Sparkles,
      accent: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
    },
    {
      label: "Conversas iniciadas",
      value: formatNumber(metrics.conversationsStarted),
      helper: `Resposta média em ${formatDuration(metrics.avgReplySeconds)}`,
      icon: MessageCircle,
      accent: "bg-teal-500/12 text-teal-600 dark:text-teal-400",
    },
    {
      label: "Pedidos atribuídos",
      value: formatNumber(metrics.orders),
      helper: `Ticket médio ${formatCurrency(metrics.averageTicket)}`,
      icon: ShoppingCart,
      accent: "bg-orange-500/12 text-orange-600 dark:text-orange-400",
    },
    {
      label: "Clientes reativados",
      value: formatNumber(metrics.reactivatedCustomers),
      helper: `${formatNumber(metrics.skipped)} ignoradas por frequência`,
      icon: UserPlus,
      accent: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    },
    {
      label: "Receita gerada",
      value: formatCurrency(metrics.revenue),
      helper: `${formatCurrency(metrics.revenuePerMessage)} por mensagem`,
      icon: TrendingUp,
      accent: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
  ];

  return (
    <PageContainer>
      <MarketingTabs />
      <div className="mb-4">
        <Button asChild variant="ghost" size="sm">
          <Link href="/marketing/campanhas">
            <ArrowLeft />
            Campanhas
          </Link>
        </Button>
      </div>
      <PageHeader
        title={campaign.name}
        description={campaign.description || "Dashboard completo da campanha e da jornada do cliente."}
        actions={
          <>
            {campaign.trackingBaseUrl && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void copyText(campaign.trackingBaseUrl ?? "", "Link rastreável")}
              >
                <Copy />
                Copiar link rastreável
              </Button>
            )}
            {campaign.status === "ACTIVE" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      async () => {
                        const summary = await marketingIntelligentService.tickWorker({
                          campaignId: campaign.id,
                          batchSize: 50,
                        });
                        toast.success(
                          `Fila processada: ${summary.sent} enviadas, ${summary.failed} falhas.`,
                        );
                      },
                      "Fila da campanha processada.",
                    )
                  }
                >
                  {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
                  Processar fila
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => marketingIntelligentService.pauseCampaign(campaign.id),
                      "Campanha pausada.",
                    )
                  }
                >
                  <Pause />
                  Pausar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm("Finalizar a campanha? Envios pendentes serão cancelados.")) return;
                    void runAction(
                      () => marketingIntelligentService.finishCampaign(campaign.id),
                      "Campanha finalizada.",
                    );
                  }}
                >
                  <CheckCircle2 />
                  Finalizar
                </Button>
              </>
            )}
            {campaign.status === "PAUSED" && (
              <>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => marketingIntelligentService.activateCampaign(campaign.id),
                      "Campanha retomada.",
                    )
                  }
                >
                  <Play />
                  Retomar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    if (!window.confirm("Finalizar a campanha? Envios pendentes serão cancelados.")) return;
                    void runAction(
                      () => marketingIntelligentService.finishCampaign(campaign.id),
                      "Campanha finalizada.",
                    );
                  }}
                >
                  <CheckCircle2 />
                  Finalizar
                </Button>
              </>
            )}
            {campaign.status === "DRAFT" && (
              <Button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    () => marketingIntelligentService.activateCampaign(campaign.id),
                    "Campanha ativada e envios agendados.",
                  )
                }
              >
                <Play />
                Ativar campanha
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => marketingIntelligentService.duplicateCampaign(campaign.id),
                  "Campanha duplicada como rascunho.",
                )
              }
            >
              <Copy />
              Duplicar
            </Button>
          </>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Badge variant="outline" className={cn("px-3 py-1", meta.className)}>
          {meta.label}
        </Badge>
        <Badge variant="outline" className="font-mono">
          campanha={campaign.trackingCode}
        </Badge>
        <Badge variant="outline">
          {SEGMENT_LABELS[campaign.segment] ?? campaign.segment}
        </Badge>
        <Badge variant="outline">
          {formatNumber(campaign.totalAudience)} clientes na audiência
        </Badge>
        <Badge variant="outline">
          {campaign.instanceName ?? "Instância automática"}
        </Badge>
        <Badge variant="outline">
          Taxa de conversão {metrics.conversionRate.toFixed(1)}%
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", kpi.accent)}>
                <kpi.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold tracking-tight">{kpi.value}</p>
            <p className="mt-0.5 text-xs font-semibold">{kpi.label}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{kpi.helper}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Jornada completa do cliente</CardTitle>
            <CardDescription>
              Do envio da mensagem até o pedido realizado e a receita gerada.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {funnel.map((step, index) => {
                const width = Math.max(3, Math.round((step.value / funnelMax) * 100));
                return (
                  <div key={step.key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold">
                        {index + 1}. {step.label}
                      </span>
                      <span className="font-bold">{formatNumber(step.value)}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-amber-500 transition-all"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Tempo médio no cardápio
                </p>
                <p className="mt-1 text-sm font-bold">
                  {formatNumber(Math.round(metrics.engagementSeconds))}s
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Retorno por mensagem
                </p>
                <p className="mt-1 text-sm font-bold">
                  {formatCurrency(metrics.revenuePerMessage)}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Pedidos / clientes
                </p>
                <p className="mt-1 text-sm font-bold">
                  {formatNumber(metrics.orders)} / {formatNumber(metrics.totalRecipients)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Link2 className="h-4 w-4 text-primary" />
              Configuração da campanha
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                Link rastreável
              </p>
              {campaign.trackingBaseUrl ? (
                <div className="mt-1 flex items-start gap-2">
                  <code className="break-all rounded-lg border bg-muted/40 px-2 py-1 text-[11px]">
                    {campaign.trackingBaseUrl}
                  </code>
                </div>
              ) : (
                <p className="mt-1 text-muted-foreground">Não disponível</p>
              )}
              {campaign.trackingShortUrl && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Link curto: <code className="font-mono">{campaign.trackingShortUrl}</code> (acrescente ?cid=token)
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Período
                </p>
                <p className="mt-0.5 font-semibold">
                  {campaign.startDate ?? "Hoje"} → {campaign.endDate ?? "Sem fim"}
                </p>
              </div>
              <div className="rounded-xl border p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Horário
                </p>
                <p className="mt-0.5 font-semibold">
                  {campaign.startTime}–{campaign.endTime}
                </p>
              </div>
              <div className="rounded-xl border p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Limite diário
                </p>
                <p className="mt-0.5 font-semibold">{formatNumber(campaign.dailyLimit)}</p>
              </div>
              <div className="rounded-xl border p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Intervalo aleatório
                </p>
                <p className="mt-0.5 font-semibold">
                  {campaign.intervalMinSeconds}–{campaign.intervalMaxSeconds}s
                </p>
              </div>
              <div className="rounded-xl border p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Frequência mínima
                </p>
                <p className="mt-0.5 font-semibold">
                  {campaign.minIntervalDays === null
                    ? "Padrão da empresa"
                    : `${campaign.minIntervalDays} dias`}
                </p>
              </div>
              <div className="rounded-xl border p-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Modelo
                </p>
                <p className="mt-0.5 font-semibold">{campaign.templateName ?? "Personalizado"}</p>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                Mensagem
              </p>
              <p className="mt-1 whitespace-pre-wrap rounded-xl border bg-muted/30 p-2.5 leading-relaxed">
                {campaign.messageBody}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" />
              Clientes da campanha ({recipients.length})
            </CardTitle>
            <CardDescription>
              Cada envio fica vinculado ao cliente, status, ID da mensagem e conversão.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {recipients.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhum cliente na fila. Ative a campanha para calcular a audiência e agendar os envios.
              </p>
            ) : (
              <div className="max-h-[440px] overflow-y-auto scrollbar-thin">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Envio</TableHead>
                      <TableHead>Resposta</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recipients.map((recipient) => {
                      const statusMeta =
                        RECIPIENT_STATUS[recipient.status] ?? RECIPIENT_STATUS.PENDING;
                      return (
                        <TableRow key={recipient.id}>
                          <TableCell>
                            <p className="text-xs font-semibold">
                              {recipient.contactName || "Sem nome"}
                            </p>
                            <p className="font-mono text-[10px] text-muted-foreground">
                              {recipient.phone}
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={cn("whitespace-nowrap text-[10px]", statusMeta.className)}
                            >
                              {statusMeta.label}
                            </Badge>
                            {recipient.lastError && (
                              <p className="mt-1 max-w-[160px] text-[10px] leading-tight text-muted-foreground">
                                {recipient.lastError}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="text-[11px] text-muted-foreground">
                            {recipient.sentAt
                              ? formatDateTime(recipient.sentAt)
                              : recipient.scheduledAt
                                ? `Agendado ${formatDateTime(recipient.scheduledAt)}`
                                : "—"}
                          </TableCell>
                          <TableCell className="text-[11px]">
                            {recipient.repliedAt ? (
                              <>
                                <span className="font-semibold">Respondeu</span>
                                <p className="text-[10px] text-muted-foreground">
                                  em {formatDuration(recipient.replyTimeSeconds)}
                                </p>
                              </>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {recipient.trackingUrl && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Copiar link rastreável do cliente"
                                onClick={() =>
                                  void copyText(recipient.trackingUrl ?? "", "Link do cliente")
                                }
                              >
                                <Copy />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-primary" />
              Últimos eventos da jornada
            </CardTitle>
            <CardDescription>
              Mensagens, cliques, aberturas do cardápio, produtos, respostas e pedidos.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {recentEvents.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhum evento registrado ainda.
              </p>
            ) : (
              <div className="max-h-[440px] divide-y overflow-y-auto scrollbar-thin">
                {recentEvents.map((event) => (
                  <div key={event.id} className="flex items-start gap-3 px-4 py-3">
                    <span
                      className={cn(
                        "mt-1 h-2 w-2 shrink-0 rounded-full",
                        event.type === "ORDER_PLACED"
                          ? "bg-emerald-500"
                          : event.type === "LINK_CLICK" || event.type === "MENU_OPEN"
                            ? "bg-indigo-500"
                            : event.type === "REPLY_RECEIVED"
                              ? "bg-sky-500"
                              : event.type === "MESSAGE_FAILED"
                                ? "bg-red-500"
                                : "bg-muted-foreground/50",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="text-xs font-semibold">{EVENT_LABELS[event.type]}</p>
                        <span className="text-[10px] text-muted-foreground">
                          {formatDateTime(event.occurredAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {event.contactName ? `${event.contactName} · ` : ""}
                        {eventDetail(event)}
                      </p>
                      {event.device && (
                        <p className="text-[10px] text-muted-foreground/80">{event.device}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
