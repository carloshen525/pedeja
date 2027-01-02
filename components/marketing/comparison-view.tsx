"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  BarChart3,
  CircleAlert,
  Loader2,
  MousePointerClick,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Trophy,
} from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatNumber } from "@/lib/format";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import type {
  CampaignComparisonDTO,
  CampaignComparisonItemDTO,
} from "@/types/marketing-intelligent";

function defaultFrom(): string {
  return new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

const TOOLTIP_STYLE = {
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "0.85rem",
  boxShadow: "0 18px 40px -18px rgb(0 0 0 / 0.35)",
  fontSize: "12px",
  color: "hsl(var(--popover-foreground))",
  padding: "10px 12px",
};

export function ComparisonView() {
  const [from, setFrom] = useState(defaultFrom());
  const [to, setTo] = useState(today());
  const [data, setData] = useState<CampaignComparisonDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (rangeFrom: string, rangeTo: string) => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await marketingIntelligentService.getComparison({
          from: rangeFrom || undefined,
          to: rangeTo || undefined,
        }),
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar a comparação.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(from, to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const byId = useMemo(() => {
    const map = new Map<string, CampaignComparisonItemDTO>();
    for (const item of data?.items ?? []) map.set(item.campaignId, item);
    return map;
  }, [data]);

  const chartData = useMemo(
    () =>
      (data?.items ?? []).map((item) => ({
        name: item.name.length > 18 ? `${item.name.slice(0, 17)}…` : item.name,
        revenue: item.metrics.revenue,
        orders: item.metrics.orders,
        clicks: item.metrics.clicks,
      })),
    [data],
  );

  if (loading && !data) {
    return (
      <PageContainer>
        <MarketingTabs />
        <Skeleton className="h-10 w-72" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-32 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-6 h-80 rounded-2xl" />
      </PageContainer>
    );
  }

  const winners = data?.winners;

  const winnerCards = [
    {
      key: "topRevenue",
      title: "Maior faturamento",
      icon: TrendingUp,
      campaignId: winners?.topRevenue ?? null,
      value: (item: CampaignComparisonItemDTO) => formatCurrency(item.metrics.revenue),
      accent: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
    {
      key: "topConversion",
      title: "Maior conversão",
      icon: Award,
      campaignId: winners?.topConversion ?? null,
      value: (item: CampaignComparisonItemDTO) => `${item.metrics.conversionRate.toFixed(1)}%`,
      accent: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
    },
    {
      key: "topAccesses",
      title: "Mais acessos",
      icon: MousePointerClick,
      campaignId: winners?.topAccesses ?? null,
      value: (item: CampaignComparisonItemDTO) =>
        `${formatNumber(item.metrics.clicks)} cliques`,
      accent: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
    },
    {
      key: "topOrders",
      title: "Mais pedidos",
      icon: ShoppingCart,
      campaignId: winners?.topOrders ?? null,
      value: (item: CampaignComparisonItemDTO) => formatNumber(item.metrics.orders),
      accent: "bg-orange-500/12 text-orange-600 dark:text-orange-400",
    },
    {
      key: "topReturn",
      title: "Maior retorno financeiro",
      icon: Trophy,
      campaignId: winners?.topReturn ?? null,
      value: (item: CampaignComparisonItemDTO) =>
        `${formatCurrency(item.metrics.revenuePerMessage)} / msg`,
      accent: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    },
  ];

  return (
    <PageContainer>
      <MarketingTabs />
      <PageHeader
        title="Comparação de campanhas"
        description="Compare o desempenho e descubra automaticamente qual campanha gerou mais receita, conversão, acessos e pedidos."
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => void load(from, to)}
            disabled={loading}
          >
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            Atualizar
          </Button>
        }
      />

      <Card className="mb-6 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="comparison-from">Período inicial</Label>
            <Input
              id="comparison-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="w-full sm:w-[180px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="comparison-to">Período final</Label>
            <Input
              id="comparison-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="w-full sm:w-[180px]"
            />
          </div>
          <Button type="button" onClick={() => void load(from, to)} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <BarChart3 />}
            Comparar período
          </Button>
          <p className="text-[11px] text-muted-foreground sm:ml-auto">
            As métricas consideram eventos e pedidos dentro do período escolhido.
          </p>
        </div>
      </Card>

      {error ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <CircleAlert className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-semibold">Não foi possível carregar a comparação</p>
          <p className="max-w-md text-xs text-muted-foreground">{error}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void load(from, to)}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <BarChart3 className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-semibold">Sem campanhas com dados no período</p>
          <p className="max-w-md text-xs text-muted-foreground">
            Ative campanhas e aguarde envios, cliques e pedidos para comparar resultados.
          </p>
          <Button asChild size="sm">
            <Link href="/marketing/campanhas">Ver campanhas</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {winnerCards.map((card) => {
              const winner = card.campaignId ? byId.get(card.campaignId) : null;
              return (
                <Card key={card.key} className="p-4">
                  <span className={cnIcon(card.accent)}>
                    <card.icon className="h-4 w-4" />
                  </span>
                  <p className="mt-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    {card.title}
                  </p>
                  {winner ? (
                    <>
                      <p className="mt-1 truncate text-sm font-extrabold" title={winner.name}>
                        {winner.name}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-primary">
                        {card.value(winner)}
                      </p>
                      <Link
                        href={`/marketing/campanhas/${winner.campaignId}`}
                        className="mt-2 inline-block text-[11px] font-semibold text-muted-foreground hover:text-primary hover:underline"
                      >
                        Ver campanha →
                      </Link>
                    </>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">Sem dados no período</p>
                  )}
                </Card>
              );
            })}
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-base">Receita, pedidos e cliques por campanha</CardTitle>
              <CardDescription>
                Comparação visual do período {data.from ?? "início"} a {data.to ?? "hoje"}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 10, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="name"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      interval={0}
                      angle={-12}
                      height={48}
                      textAnchor="end"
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
                        if (name === "orders") return [formatNumber(numeric), "Pedidos"];
                        return [formatNumber(numeric), "Cliques"];
                      }}
                    />
                    <Area
                      yAxisId="money"
                      type="monotone"
                      dataKey="revenue"
                      name="revenue"
                      stroke="hsl(var(--chart-1))"
                      fill="hsl(var(--chart-1))"
                      fillOpacity={0.14}
                      strokeWidth={2}
                    />
                    <Bar
                      yAxisId="count"
                      dataKey="orders"
                      name="orders"
                      fill="hsl(var(--chart-2))"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                    <Bar
                      yAxisId="count"
                      dataKey="clicks"
                      name="clicks"
                      fill="hsl(var(--chart-4))"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={36}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="mt-6 overflow-hidden">
            <div className="border-b p-4">
              <p className="text-sm font-bold">Detalhamento por campanha</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Métricas completas do período selecionado.
              </p>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[180px]">Campanha</TableHead>
                  <TableHead className="text-right">Enviadas</TableHead>
                  <TableHead className="text-right">Cliques</TableHead>
                  <TableHead className="text-right">Cardápio</TableHead>
                  <TableHead className="text-right">Conversas</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">Reativados</TableHead>
                  <TableHead className="text-right">Receita</TableHead>
                  <TableHead className="text-right">Ticket médio</TableHead>
                  <TableHead className="text-right">Conversão</TableHead>
                  <TableHead className="text-right">Retorno/msg</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.campaignId}>
                    <TableCell>
                      <Link
                        href={`/marketing/campanhas/${item.campaignId}`}
                        className="text-xs font-semibold hover:text-primary hover:underline"
                      >
                        {item.name}
                      </Link>
                      <div className="mt-1 flex gap-1">
                        {data.winners.topRevenue === item.campaignId && (
                          <Badge variant="outline" className="text-[10px]">💰 Receita</Badge>
                        )}
                        {data.winners.topConversion === item.campaignId && (
                          <Badge variant="outline" className="text-[10px]">🎯 Conversão</Badge>
                        )}
                        {data.winners.topOrders === item.campaignId && (
                          <Badge variant="outline" className="text-[10px]">🛒 Pedidos</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-xs">{formatNumber(item.metrics.sent)}</TableCell>
                    <TableCell className="text-right text-xs">{formatNumber(item.metrics.clicks)}</TableCell>
                    <TableCell className="text-right text-xs">{formatNumber(item.metrics.menuViews)}</TableCell>
                    <TableCell className="text-right text-xs">{formatNumber(item.metrics.conversationsStarted)}</TableCell>
                    <TableCell className="text-right text-xs font-semibold">{formatNumber(item.metrics.orders)}</TableCell>
                    <TableCell className="text-right text-xs">{formatNumber(item.metrics.reactivatedCustomers)}</TableCell>
                    <TableCell className="text-right text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(item.metrics.revenue)}
                    </TableCell>
                    <TableCell className="text-right text-xs">{formatCurrency(item.metrics.averageTicket)}</TableCell>
                    <TableCell className="text-right text-xs font-semibold">
                      {item.metrics.conversionRate.toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      {formatCurrency(item.metrics.revenuePerMessage)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </PageContainer>
  );
}

function cnIcon(accent: string): string {
  return `flex h-9 w-9 items-center justify-center rounded-xl ${accent}`;
}
