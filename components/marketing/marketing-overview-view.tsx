"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  BarChart3,
  Brain,
  Clock,
  DollarSign,
  Lightbulb,
  Loader2,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  Package,
  RefreshCw,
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
  formatCurrency,
  formatDateKeyLabel,
  formatDateTime,
  formatNumber,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import type {
  CampaignStatusValue,
  MarketingOverviewDTO,
} from "@/types/marketing-intelligent";

const STATUS_STYLES: Record<CampaignStatusValue, string> = {
  DRAFT: "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  ACTIVE: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  PAUSED: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  FINISHED: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
};

const STATUS_LABELS: Record<CampaignStatusValue, string> = {
  DRAFT: "Rascunho",
  ACTIVE: "Ativa",
  PAUSED: "Pausada",
  FINISHED: "Finalizada",
};

const TOOLTIP_STYLE = {
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "0.85rem",
  boxShadow: "0 18px 40px -18px rgb(0 0 0 / 0.35)",
  fontSize: "12px",
  color: "hsl(var(--popover-foreground))",
  padding: "10px 12px",
};

export function MarketingOverviewView() {
  const [data, setData] = useState<MarketingOverviewDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ticking, setTicking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await marketingIntelligentService.getOverview());
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar o Marketing Inteligente.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleTick() {
    if (ticking) return;
    setTicking(true);
    try {
      const summary = await marketingIntelligentService.tickWorker({ batchSize: 20 });
      toast.success(
        `Processamento concluído: ${summary.sent} enviadas, ${summary.failed} falhas, ${summary.skipped} ignoradas.`,
      );
      await load();
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível processar a fila agora.",
      );
    } finally {
      setTicking(false);
    }
  }

  if (loading && !data) {
    return (
      <PageContainer>
        <MarketingTabs />
        <Skeleton className="h-10 w-72" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-6 h-80 rounded-2xl" />
      </PageContainer>
    );
  }

  if (error || !data) {
    return (
      <PageContainer>
        <MarketingTabs />
        <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <Megaphone className="h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 text-xl font-bold">Não foi possível carregar o Marketing</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {error ?? "Tente novamente em instantes."}
          </p>
          <Button type="button" variant="outline" className="mt-5" onClick={() => void load()}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      </PageContainer>
    );
  }

  const { totals, insights, contacts, instances, campaignStatusCounts } = data;
  const chartData = data.series.map((point) => ({
    ...point,
    label: formatDateKeyLabel(point.date),
  }));

  const kpis = [
    {
      label: "Receita gerada",
      value: formatCurrency(totals.revenue),
      helper: `${formatCurrency(totals.revenuePerMessage)} por mensagem`,
      icon: DollarSign,
      accent: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Pedidos atribuídos",
      value: formatNumber(totals.orders),
      helper: `Ticket médio ${formatCurrency(totals.averageTicket)}`,
      icon: ShoppingCart,
      accent: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    },
    {
      label: "Taxa de conversão",
      value: `${totals.conversionRate.toFixed(1)}%`,
      helper: `${formatNumber(totals.sent)} mensagens enviadas`,
      icon: TrendingUp,
      accent: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
    },
    {
      label: "Clientes reativados",
      value: formatNumber(totals.reactivatedCustomers),
      helper: `${formatNumber(totals.conversationsStarted)} conversas iniciadas`,
      icon: UserPlus,
      accent: "bg-orange-500/12 text-orange-600 dark:text-orange-400",
    },
    {
      label: "Cliques rastreados",
      value: formatNumber(totals.clicks),
      helper: `${formatNumber(totals.menuViews)} aberturas do cardápio`,
      icon: MousePointerClick,
      accent: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
    },
    {
      label: "Campanhas ativas",
      value: formatNumber(totals.activeCampaigns),
      helper: `${formatNumber(totals.campaigns)} campanhas no total`,
      icon: Megaphone,
      accent: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    },
    {
      label: "Base de clientes",
      value: formatNumber(contacts.total),
      helper: `${formatNumber(contacts.withOrders)} já compraram`,
      icon: Users,
      accent: "bg-teal-500/12 text-teal-600 dark:text-teal-400",
    },
    {
      label: "Mensagens entregues",
      value: formatNumber(totals.delivered),
      helper: `${formatNumber(totals.sent)} enviadas no período`,
      icon: MessageCircle,
      accent: "bg-lime-500/12 text-lime-700 dark:text-lime-400",
    },
  ];

  return (
    <PageContainer>
      <MarketingTabs />
      <PageHeader
        title="Marketing Inteligente"
        description="Campanhas automáticas no WhatsApp, jornada completa do cliente e retorno financeiro de cada ação."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void handleTick()}
              disabled={ticking}
            >
              {ticking ? <Loader2 className="animate-spin" /> : <Sparkles />}
              Processar fila
            </Button>
            <Button asChild size="lg">
              <Link href="/marketing/campanhas">
                <Megaphone />
                Nova campanha
              </Link>
            </Button>
          </>
        }
      />

      <div
        className={cn(
          "mb-6 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between",
          instances.connected > 0
            ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10"
            : "border-amber-200 bg-amber-50/70 dark:border-amber-500/30 dark:bg-amber-500/10",
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              instances.connected > 0
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/15 text-amber-600 dark:text-amber-400",
            )}
          >
            <MessageCircle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold">
              {instances.connected > 0
                ? `${instances.connected} instância(s) do WhatsApp conectada(s)`
                : "Nenhuma instância do WhatsApp conectada"}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {instances.total === 0
                ? "Conecte sua conta do WhatsApp via Evolution API para começar a enviar campanhas."
                : instances.connected > 0
                  ? "Campanhas ativas já podem ser distribuídas automaticamente pelo worker."
                  : "Reconecte sua instância em Configurações > WhatsApp para retomar os envios."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/marketing/contatos">
              <Users />
              Base de clientes
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/configuracoes/whatsapp">
              <MessageCircle />
              Configurar WhatsApp
            </Link>
          </Button>
        </div>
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
            <p className="mt-0.5 text-xs font-semibold text-foreground">{kpi.label}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{kpi.helper}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Desempenho dos últimos 30 dias
            </CardTitle>
            <CardDescription>
              Receita, cliques e conversões gerados pelas campanhas no período.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted-foreground">
                Ainda não há dados no período.
              </p>
            ) : (
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={chartData}
                    margin={{ top: 10, right: 8, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="hsl(var(--border))"
                    />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      minTickGap={22}
                    />
                    <YAxis
                      yAxisId="money"
                      tickLine={false}
                      axisLine={false}
                      width={72}
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      tickFormatter={(value) => `R$${Number(value)}`}
                    />
                    <YAxis
                      yAxisId="count"
                      orientation="right"
                      tickLine={false}
                      axisLine={false}
                      width={36}
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value, name) => {
                        const numeric = typeof value === "number" ? value : Number(value);
                        if (name === "revenue") return [formatCurrency(numeric), "Receita"];
                        if (name === "clicks") return [formatNumber(numeric), "Cliques"];
                        if (name === "conversions") return [formatNumber(numeric), "Pedidos"];
                        return [formatNumber(numeric), String(name)];
                      }}
                    />
                    <Area
                      yAxisId="money"
                      type="monotone"
                      dataKey="revenue"
                      name="revenue"
                      stroke="hsl(var(--chart-1))"
                      fill="hsl(var(--chart-1))"
                      fillOpacity={0.12}
                      strokeWidth={2}
                    />
                    <Line
                      yAxisId="count"
                      type="monotone"
                      dataKey="clicks"
                      name="clicks"
                      stroke="hsl(var(--chart-2))"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Line
                      yAxisId="count"
                      type="monotone"
                      dataKey="conversions"
                      name="conversions"
                      stroke="hsl(var(--chart-4))"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-4 w-4 text-primary" />
              Inteligência da base
            </CardTitle>
            <CardDescription>
              Insights gerados por regras estatísticas (arquitetura pronta para IA).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  Melhor horário
                </p>
                <p className="mt-1.5 text-lg font-extrabold">{insights.bestHour.label}</p>
                <p className="text-[11px] text-muted-foreground">
                  {insights.bestHour.hour !== null
                    ? `${insights.bestHour.rate}% de resposta em ${insights.bestHour.sample} envios`
                    : "Envie campanhas para gerar dados"}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/30 p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Melhor dia
                </p>
                <p className="mt-1.5 text-lg font-extrabold">{insights.bestWeekday.label}</p>
                <p className="text-[11px] text-muted-foreground">
                  {insights.bestWeekday.weekday !== null
                    ? `${insights.bestWeekday.rate}% de resposta`
                    : "Sem dados suficientes"}
                </p>
              </div>
            </div>
            {insights.recommendations.length > 0 && (
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
                <p className="flex items-center gap-1.5 text-xs font-bold text-primary">
                  <Lightbulb className="h-3.5 w-3.5" />
                  Recomendações
                </p>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                  {insights.recommendations.slice(0, 4).map((text) => (
                    <li key={text} className="flex gap-1.5">
                      <span className="text-primary">•</span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 text-center">
              {(["DRAFT", "ACTIVE", "PAUSED", "FINISHED"] as const).map((status) => (
                <div key={status} className="rounded-xl border p-2.5">
                  <p className="text-lg font-extrabold">{campaignStatusCounts[status]}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {STATUS_LABELS[status]}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" />
              Campanhas recentes
            </CardTitle>
            <CardDescription>Últimas campanhas criadas e seu retorno.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentCampaigns.length === 0 ? (
              <div className="rounded-xl border border-dashed p-8 text-center">
                <p className="text-sm font-semibold">Nenhuma campanha ainda</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Crie sua primeira campanha para medir acessos, pedidos e receita.
                </p>
                <Button asChild size="sm" className="mt-4">
                  <Link href="/marketing/campanhas">Criar campanha</Link>
                </Button>
              </div>
            ) : (
              data.recentCampaigns.map((campaign) => (
                <Link
                  key={campaign.id}
                  href={`/marketing/campanhas/${campaign.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border bg-background p-3.5 transition-colors hover:border-primary/40 hover:bg-accent/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold">{campaign.name}</p>
                      <Badge variant="outline" className={STATUS_STYLES[campaign.status]}>
                        {STATUS_LABELS[campaign.status]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatNumber(campaign.metrics?.sent ?? 0)} enviadas ·{" "}
                      {formatNumber(campaign.metrics?.orders ?? 0)} pedidos ·{" "}
                      {formatCurrency(campaign.metrics?.revenue ?? 0)}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Destaques inteligentes
            </CardTitle>
            <CardDescription>
              Mensagens, produtos e clientes com maior potencial.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                <Megaphone className="h-3.5 w-3.5" />
                Campanhas com maior conversão
              </p>
              {insights.topCampaignsByConversion.length === 0 ? (
                <p className="text-xs text-muted-foreground">Sem campanhas enviadas ainda.</p>
              ) : (
                <div className="space-y-1.5">
                  {insights.topCampaignsByConversion.slice(0, 3).map((item) => (
                    <div key={item.campaignId} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                      <span className="truncate text-xs font-semibold">{item.name}</span>
                      <span className="shrink-0 text-xs font-bold text-primary">
                        {item.conversionRate}% · {formatCurrency(item.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                <MessageCircle className="h-3.5 w-3.5" />
                Mensagens que geram mais respostas
              </p>
              {insights.topMessages.length === 0 ? (
                <p className="text-xs text-muted-foreground">Sem mensagens enviadas ainda.</p>
              ) : (
                <div className="space-y-1.5">
                  {insights.topMessages.slice(0, 3).map((item) => (
                    <div key={item.campaignId} className="rounded-lg border px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold">{item.name}</span>
                        <span className="shrink-0 text-xs font-bold text-sky-600 dark:text-sky-400">
                          {item.replyRate}% respostas
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                        {item.snippet || "—"} · {item.replies}/{item.sent} responderam
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                <Package className="h-3.5 w-3.5" />
                Produtos mais acessados após campanhas
              </p>
              {insights.topViewedProducts.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhum produto visualizado via campanha.</p>
              ) : (
                <div className="space-y-1.5">
                  {insights.topViewedProducts.slice(0, 3).map((item) => (
                    <div key={item.productId ?? item.productName} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                      <span className="truncate text-xs font-semibold">{item.productName}</span>
                      <span className="shrink-0 text-xs font-bold text-violet-600 dark:text-violet-400">
                        {formatNumber(item.views)} visualizações
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                <Package className="h-3.5 w-3.5" />
                Produtos mais vendidos por campanhas
              </p>
              {insights.topSoldProducts.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma venda atribuída ainda.</p>
              ) : (
                <div className="space-y-1.5">
                  {insights.topSoldProducts.slice(0, 3).map((item) => (
                    <div key={item.productId ?? item.productName} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                      <span className="truncate text-xs font-semibold">{item.productName}</span>
                      <span className="shrink-0 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {item.quantity}x · {formatCurrency(item.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                <Users className="h-3.5 w-3.5" />
                Clientes com maior potencial de retorno
              </p>
              {insights.potentialCustomers.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Cadastre clientes ou importe pedidos para calcular o potencial.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {insights.potentialCustomers.slice(0, 3).map((customer) => (
                    <div key={customer.contactId} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">
                          {customer.name || customer.phone}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {customer.reason}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-bold">
                        {formatCurrency(customer.totalSpent)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <p className="text-[11px] text-muted-foreground">
              Insights atualizados em {formatDateTime(insights.generatedAt)} · provedor: regras (IA-ready)
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          href="/marketing/comparacao"
          className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40"
        >
          <p className="text-sm font-semibold">Comparar campanhas</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Veja qual campanha trouxe mais faturamento, conversão, acessos e pedidos.
          </p>
        </Link>
        <Link
          href="/marketing/relatorios"
          className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40"
        >
          <p className="text-sm font-semibold">Relatórios e gráficos</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Acompanhe mensagens, cliques, conversões, receita e crescimento.
          </p>
        </Link>
        <Link
          href="/marketing/historico"
          className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40"
        >
          <p className="text-sm font-semibold">Histórico de envios</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Cliente, campanha, mensagem, status, ID da Evolution e conversão obtida.
          </p>
        </Link>
      </div>
    </PageContainer>
  );
}
