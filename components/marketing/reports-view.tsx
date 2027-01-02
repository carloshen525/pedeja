"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  CircleAlert,
  DollarSign,
  Loader2,
  MessageCircle,
  MousePointerClick,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { MarketingTabs } from "@/components/marketing/marketing-tabs";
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
  formatCurrency,
  formatDateKeyLabel,
  formatNumber,
} from "@/lib/format";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import type { CampaignReportDTO } from "@/types/marketing-intelligent";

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

export function ReportsView() {
  const [from, setFrom] = useState(defaultFrom());
  const [to, setTo] = useState(today());
  const [report, setReport] = useState<CampaignReportDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (rangeFrom: string, rangeTo: string) => {
    setLoading(true);
    setError(null);
    try {
      setReport(
        await marketingIntelligentService.getReport({
          from: rangeFrom || undefined,
          to: rangeTo || undefined,
        }),
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar o relatório.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(from, to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const series = (report?.series ?? []).map((point) => ({
    ...point,
    label: formatDateKeyLabel(point.date),
  }));

  const kpis = report
    ? [
        {
          label: "Mensagens enviadas",
          value: formatNumber(report.totals.sent),
          helper: `${formatNumber(report.totals.delivered)} entregues`,
          icon: MessageCircle,
          accent: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
        },
        {
          label: "Cliques",
          value: formatNumber(report.totals.clicks),
          helper: `${formatNumber(report.totals.menuViews)} aberturas do cardápio`,
          icon: MousePointerClick,
          accent: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400",
        },
        {
          label: "Conversões",
          value: formatNumber(report.totals.orders),
          helper: `${formatNumber(report.totals.conversationsStarted)} conversas iniciadas`,
          icon: ShoppingCart,
          accent: "bg-orange-500/12 text-orange-600 dark:text-orange-400",
        },
        {
          label: "Receita",
          value: formatCurrency(report.totals.revenue),
          helper: `Ticket médio ${formatCurrency(report.totals.averageTicket)}`,
          icon: DollarSign,
          accent: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
        },
        {
          label: "Clientes reativados",
          value: formatNumber(report.totals.reactivatedCustomers),
          helper: `Taxa de conversão ${report.totals.conversionRate.toFixed(1)}%`,
          icon: UserPlus,
          accent: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
        },
        {
          label: "Crescimento das campanhas",
          value: formatNumber(report.totals.campaigns),
          helper: `${formatNumber(report.totals.activeCampaigns)} ativas`,
          icon: TrendingUp,
          accent: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
        },
      ]
    : [];

  return (
    <PageContainer>
      <MarketingTabs />
      <PageHeader
        title="Relatórios de campanhas"
        description="Acompanhe mensagens enviadas, cliques, conversões, receita, clientes reativados e o crescimento das campanhas ao longo do tempo."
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
            <Label htmlFor="report-from">De</Label>
            <Input
              id="report-from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="w-full sm:w-[180px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="report-to">Até</Label>
            <Input
              id="report-to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="w-full sm:w-[180px]"
            />
          </div>
          <Button type="button" onClick={() => void load(from, to)} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <BarChart3 />}
            Gerar relatório
          </Button>
        </div>
      </Card>

      {loading && !report ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      ) : error || !report ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <CircleAlert className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-semibold">Não foi possível carregar o relatório</p>
          <p className="max-w-md text-xs text-muted-foreground">
            {error ?? "Tente novamente em instantes."}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => void load(from, to)}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
            {kpis.map((kpi) => (
              <Card key={kpi.label} className="p-4">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${kpi.accent}`}>
                  <kpi.icon className="h-4 w-4" />
                </span>
                <p className="mt-3 text-xl font-extrabold tracking-tight">{kpi.value}</p>
                <p className="mt-0.5 text-[11px] font-semibold">{kpi.label}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">{kpi.helper}</p>
              </Card>
            ))}
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Mensagens enviadas e cliques</CardTitle>
                <CardDescription>Evolução diária no período selecionado.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={series} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        minTickGap={24}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        width={40}
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        allowDecimals={false}
                      />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line
                        type="monotone"
                        dataKey="sent"
                        name="Enviadas"
                        stroke="hsl(var(--chart-1))"
                        strokeWidth={2}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="clicks"
                        name="Cliques"
                        stroke="hsl(var(--chart-2))"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Conversões e receita</CardTitle>
                <CardDescription>Pedidos atribuídos e faturamento por dia.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={series} margin={{ top: 10, right: 8, left: -8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        minTickGap={24}
                      />
                      <YAxis
                        yAxisId="money"
                        tickLine={false}
                        axisLine={false}
                        width={70}
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        tickFormatter={(value) => `R$${Number(value)}`}
                      />
                      <YAxis
                        yAxisId="count"
                        orientation="right"
                        tickLine={false}
                        axisLine={false}
                        width={32}
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        allowDecimals={false}
                      />
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(value, name) => {
                          const numeric = typeof value === "number" ? value : Number(value);
                          if (name === "Receita") return [formatCurrency(numeric), "Receita"];
                          return [formatNumber(numeric), "Conversões"];
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area
                        yAxisId="money"
                        type="monotone"
                        dataKey="revenue"
                        name="Receita"
                        stroke="hsl(var(--chart-3))"
                        fill="hsl(var(--chart-3))"
                        fillOpacity={0.16}
                        strokeWidth={2}
                      />
                      <Bar
                        yAxisId="count"
                        dataKey="conversions"
                        name="Conversões"
                        fill="hsl(var(--chart-2))"
                        radius={[5, 5, 0, 0]}
                        maxBarSize={28}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Clientes reativados e crescimento das campanhas</CardTitle>
                <CardDescription>
                  Reativações atribuídas e novas campanhas criadas por dia.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={series} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        minTickGap={24}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        width={36}
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                        allowDecimals={false}
                      />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="reactivated"
                        name="Clientes reativados"
                        fill="hsl(var(--chart-4))"
                        radius={[5, 5, 0, 0]}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="campaigns"
                        name="Campanhas criadas"
                        fill="hsl(var(--chart-1))"
                        radius={[5, 5, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </PageContainer>
  );
}
