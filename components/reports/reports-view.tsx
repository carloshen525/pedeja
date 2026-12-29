"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Banknote,
  BarChart3,
  CalendarDays,
  CircleAlert,
  CircleDollarSign,
  CreditCard,
  Loader2,
  QrCode,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Trophy,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { ProductImage } from "@/components/products/product-image";
import { RevenueChart, type RevenueChartPoint } from "@/components/reports/revenue-chart";
import { StatCard } from "@/components/dashboard/stat-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useRealtime } from "@/hooks/use-realtime";
import {
  addDays,
  addMonths,
  diffInCalendarDays,
  endOfMonth,
  formatDateKey,
  parseDateOnly,
  startOfDay,
  startOfMonth,
} from "@/lib/dates";
import {
  formatCurrency,
  formatDateKeyLabel,
  formatMonthKeyLabel,
  formatNumber,
  formatTime,
} from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/payment-methods";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { reportsService } from "@/services/reports.service";
import type { PaymentMethod } from "@/types/order";
import type { ReportDTO } from "@/types/reports";

type PresetId = "today" | "7d" | "30d" | "month" | "last-month" | "custom";

const PRESETS: Array<{ id: Exclude<PresetId, "custom">; label: string }> = [
  { id: "today", label: "Hoje" },
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "month", label: "Este mês" },
  { id: "last-month", label: "Mês passado" },
];

const MAX_REPORT_RANGE_DAYS = 366;

function getPresetRange(preset: Exclude<PresetId, "custom">): {
  from: string;
  to: string;
} {
  const today = startOfDay(new Date());
  let from = today;
  let to = today;

  if (preset === "7d") {
    from = addDays(today, -6);
  } else if (preset === "30d") {
    from = addDays(today, -29);
  } else if (preset === "month") {
    from = startOfMonth(today);
  } else if (preset === "last-month") {
    const previousMonth = addMonths(today, -1);
    from = startOfMonth(previousMonth);
    to = endOfMonth(previousMonth);
  }

  return { from: formatDateKey(from), to: formatDateKey(to) };
}

const PAYMENT_ICONS: Record<PaymentMethod, LucideIcon> = {
  CASH: Banknote,
  PIX: QrCode,
  DEBIT_CARD: CreditCard,
  CREDIT_CARD: WalletCards,
};

const PAYMENT_STYLES: Record<
  PaymentMethod,
  { icon: string; bar: string }
> = {
  CASH: {
    icon: "bg-primary/10 text-primary",
    bar: "bg-primary",
  },
  PIX: {
    icon: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    bar: "bg-emerald-500",
  },
  DEBIT_CARD: {
    icon: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    bar: "bg-sky-500",
  },
  CREDIT_CARD: {
    icon: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
    bar: "bg-violet-500",
  },
};

interface ReportsViewProps {
  initialFrom: string;
  initialTo: string;
  initialReport: ReportDTO;
  initialUpdatedAt: string;
}

export function ReportsView({
  initialFrom,
  initialTo,
  initialReport,
  initialUpdatedAt,
}: ReportsViewProps) {
  const { orderRevision } = useRealtime();

  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [preset, setPreset] = useState<PresetId>("month");
  const [appliedRange, setAppliedRange] = useState({
    from: initialFrom,
    to: initialTo,
  });
  const [report, setReport] = useState<ReportDTO>(initialReport);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState(initialUpdatedAt);
  const [refreshToken, setRefreshToken] = useState(0);

  const initialEffect = useRef(true);
  const loadSequence = useRef(0);
  const lastOrderRevision = useRef(orderRevision);

  const fetchReport = useCallback(async (filters: { from: string; to: string }) => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setError(null);

    try {
      const fresh = await reportsService.get(filters);
      if (sequence !== loadSequence.current) return;
      setReport(fresh);
      setUpdatedAt(new Date().toISOString());
    } catch (requestError) {
      if (sequence !== loadSequence.current) return;
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível atualizar o relatório. Tente novamente.",
      );
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialEffect.current) {
      initialEffect.current = false;
      return;
    }
    void fetchReport(appliedRange);
  }, [appliedRange, refreshToken, fetchReport]);

  useEffect(() => {
    if (orderRevision === lastOrderRevision.current) return;
    lastOrderRevision.current = orderRevision;

    const timer = window.setTimeout(() => {
      setRefreshToken((value) => value + 1);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [orderRevision]);

  function applyPreset(nextPreset: Exclude<PresetId, "custom">) {
    const range = getPresetRange(nextPreset);
    setPreset(nextPreset);
    setFrom(range.from);
    setTo(range.to);
    setAppliedRange(range);
  }

  function handleApplyCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsedFrom = parseDateOnly(from);
    const parsedTo = parseDateOnly(to);

    if (!parsedFrom || !parsedTo) {
      toast.error("Informe a data inicial e a data final.");
      return;
    }
    if (parsedFrom.getTime() > parsedTo.getTime()) {
      toast.error("A data inicial não pode ser posterior à data final.");
      return;
    }
    if (diffInCalendarDays(parsedFrom, parsedTo) + 1 > MAX_REPORT_RANGE_DAYS) {
      toast.error(`O período máximo do relatório é de ${MAX_REPORT_RANGE_DAYS} dias.`);
      return;
    }

    setPreset("custom");
    setAppliedRange({ from, to });
  }

  function handleRetry() {
    setRefreshToken((value) => value + 1);
  }

  const dailyChartData = useMemo<RevenueChartPoint[]>(
    () =>
      report.dailyRevenue.map((point) => ({
        label: formatDateKeyLabel(point.date),
        revenue: point.revenue,
        orders: point.orders,
      })),
    [report.dailyRevenue],
  );

  const monthlyChartData = useMemo<RevenueChartPoint[]>(
    () =>
      report.monthlyRevenue.map((point) => ({
        label: formatMonthKeyLabel(point.month),
        revenue: point.revenue,
        orders: point.orders,
      })),
    [report.monthlyRevenue],
  );

  const topProductMaxQuantity = useMemo(
    () => Math.max(1, ...report.topProducts.map((product) => product.quantity)),
    [report.topProducts],
  );

  const periodLabel = `${formatDateKeyLabel(report.from)} a ${formatDateKeyLabel(report.to)}`;

  return (
    <PageContainer>
      <PageHeader
        title="Relatórios"
        description="Acompanhe o faturamento, as comandas fechadas e os produtos mais vendidos."
        actions={
          <span className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-3.5 text-xs font-medium text-muted-foreground">
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                Atualizando...
              </>
            ) : (
              <>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Atualizado às {formatTime(updatedAt)}
              </>
            )}
          </span>
        }
      />

      <Card className="mb-6 p-4 sm:p-5">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPreset(item.id)}
                disabled={loading && preset === item.id}
                className={cn(
                  "rounded-full border px-4 py-2 text-xs font-semibold transition-colors",
                  preset === item.id
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
            {preset === "custom" && (
              <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
                Período personalizado
              </span>
            )}
          </div>

          <form
            onSubmit={handleApplyCustom}
            className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end"
          >
            <div className="grid flex-1 grid-cols-2 gap-3 sm:max-w-md">
              <div className="space-y-1.5">
                <label
                  htmlFor="report-from"
                  className="text-xs font-semibold text-muted-foreground"
                >
                  Data inicial
                </label>
                <Input
                  id="report-from"
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(event) => {
                    setFrom(event.target.value);
                    setPreset("custom");
                  }}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="report-to"
                  className="text-xs font-semibold text-muted-foreground"
                >
                  Data final
                </label>
                <Input
                  id="report-to"
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(event) => {
                    setTo(event.target.value);
                    setPreset("custom");
                  }}
                  className="tabular-nums"
                />
              </div>
            </div>
            <Button type="submit" variant="outline" disabled={loading}>
              <CalendarDays />
              Aplicar período
            </Button>
            <p className="text-xs leading-relaxed text-muted-foreground sm:ml-auto sm:max-w-[240px] sm:text-right">
              Exibindo vendas de{" "}
              <span className="font-semibold text-foreground">{periodLabel}</span>.
            </p>
          </form>
        </div>
      </Card>

      {error && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          <span className="flex items-start gap-2.5">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRetry}
            disabled={loading}
          >
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      )}

      <div className={cn("space-y-6 transition-opacity", loading && "opacity-70")}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Faturamento do período"
            value={formatCurrency(report.summary.revenue)}
            helper={`Vendas de ${periodLabel}`}
            icon={CircleDollarSign}
            tone="orange"
          />
          <StatCard
            label="Comandas fechadas"
            value={formatNumber(report.summary.closedOrders)}
            helper="Comandas pagas no período"
            icon={ReceiptText}
            tone="violet"
          />
          <StatCard
            label="Ticket médio"
            value={formatCurrency(report.summary.averageTicket)}
            helper="Valor médio por comanda fechada"
            icon={TrendingUp}
            tone="sky"
          />
          <StatCard
            label="Itens vendidos"
            value={formatNumber(report.summary.itemsSold)}
            helper="Soma das quantidades vendidas"
            icon={ShoppingBag}
            tone="emerald"
          />
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Faturamento diário</CardTitle>
              <CardDescription>
                Vendas fechadas por dia no período de {periodLabel}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {report.summary.closedOrders === 0 ? (
                <div className="flex h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/20 px-6 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                    <BarChart3 className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-sm font-semibold">
                    Nenhuma venda registrada neste período
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                    Escolha outro período ou feche comandas no caixa para
                    visualizar o faturamento diário.
                  </p>
                </div>
              ) : (
                <RevenueChart data={dailyChartData} colorVar="--chart-1" />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Formas de pagamento</CardTitle>
              <CardDescription>
                Como os recebimentos do período foram distribuídos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {report.paymentMethods.map((payment) => {
                const Icon = PAYMENT_ICONS[payment.method];
                const styles = PAYMENT_STYLES[payment.method];
                const percentage =
                  report.summary.revenue > 0
                    ? Math.round((payment.total / report.summary.revenue) * 100)
                    : 0;

                return (
                  <div key={payment.method}>
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                          styles.icon,
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold">
                            {PAYMENT_METHOD_LABELS[payment.method]}
                          </p>
                          <p className="shrink-0 text-sm font-bold tabular-nums">
                            {formatCurrency(payment.total)}
                          </p>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span>
                            {payment.count}{" "}
                            {payment.count === 1 ? "comanda" : "comandas"}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {percentage}%
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="ml-[52px] mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full transition-all duration-500", styles.bar)}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Faturamento mensal</CardTitle>
              <CardDescription>
                Vendas fechadas nos últimos 12 meses.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RevenueChart data={monthlyChartData} colorVar="--chart-2" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" />
                Produtos mais vendidos
              </CardTitle>
              <CardDescription>
                Ranking por quantidade vendida no período.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {report.topProducts.length === 0 ? (
                <div className="flex h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/20 px-6 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                    <ShoppingBag className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-sm font-semibold">
                    Nenhum produto vendido no período
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    O ranking aparece assim que houver comandas fechadas.
                  </p>
                </div>
              ) : (
                <div className="max-h-[300px] space-y-3 overflow-y-auto pr-1 scrollbar-thin">
                  {report.topProducts.map((product, index) => {
                    const width = Math.max(
                      6,
                      Math.round((product.quantity / topProductMaxQuantity) * 100),
                    );

                    return (
                      <div key={product.productId}>
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                              index === 0
                                ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                : index === 1
                                  ? "bg-zinc-400/20 text-zinc-600 dark:text-zinc-300"
                                  : index === 2
                                    ? "bg-orange-700/15 text-orange-800 dark:text-orange-300"
                                    : "bg-muted text-muted-foreground",
                            )}
                          >
                            {index + 1}
                          </span>
                          <ProductImage
                            imageUrl={product.imageUrl}
                            thumbnailUrl={product.thumbnailUrl}
                            alt={product.name}
                            sizes="40px"
                            className="h-10 w-10 shrink-0 rounded-lg border"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate text-sm font-semibold">
                                {product.name}
                              </p>
                              <span className="shrink-0 text-xs font-bold text-primary">
                                {formatNumber(product.quantity)} un.
                              </span>
                            </div>
                            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                              <span>{formatCurrency(product.revenue)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="ml-[92px] mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary/80 transition-all duration-500"
                            style={{ width: `${width}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {loading && (
        <div className="sr-only" role="status" aria-live="polite">
          Atualizando relatório...
        </div>
      )}
    </PageContainer>
  );
}
