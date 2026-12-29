"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChefHat,
  CircleCheck,
  ClipboardList,
  CircleDollarSign,
  Loader2,
  Plus,
  ReceiptText,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useRealtime } from "@/hooks/use-realtime";
import { useSession } from "@/hooks/use-session";
import { formatCurrency, formatOrderNumber, formatTime } from "@/lib/format";
import {
  ACTIVE_ORDER_STATUSES,
  ORDER_STATUS_BAR_CLASSES,
  ORDER_STATUS_DOT_CLASSES,
  ORDER_STATUS_LABELS,
} from "@/lib/order-status";
import { canAccessPath } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { dashboardService } from "@/services/reports.service";
import type { DashboardDTO } from "@/types/dashboard";

interface DashboardViewProps {
  initialDashboard: DashboardDTO;
}

export function DashboardView({ initialDashboard }: DashboardViewProps) {
  const session = useSession();
  const { orders, orderRevision } = useRealtime();
  const [summary, setSummary] = useState<DashboardDTO>(initialDashboard);
  const [updating, setUpdating] = useState(false);
  const initialRevision = useRef(orderRevision);

  useEffect(() => {
    if (orderRevision === initialRevision.current) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setUpdating(true);
      try {
        const fresh = await dashboardService.get();
        if (!cancelled) setSummary(fresh);
      } catch (error) {
        console.error("[dashboard] Falha ao atualizar indicadores:", error);
      } finally {
        if (!cancelled) setUpdating(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [orderRevision]);

  const activeOrders = orders.length;
  const preparing = useMemo(
    () => orders.filter((order) => order.status === "PREPARING").length,
    [orders],
  );
  const completed = useMemo(
    () =>
      orders.filter(
        (order) => order.status === "READY" || order.status === "DELIVERED",
      ).length,
    [orders],
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const status of ACTIVE_ORDER_STATUSES) counts[status] = 0;
    for (const order of orders) {
      if (order.status in counts) counts[order.status] += 1;
    }
    return counts;
  }, [orders]);

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        )
        .slice(0, 6),
    [orders],
  );

  const firstName = session.name.split(" ")[0] || session.name;
  const canOpenOrders = canAccessPath(session.role, "/orders");
  const canOpenCashier = canAccessPath(session.role, "/cashier");
  const canOpenReports = canAccessPath(session.role, "/reports");

  return (
    <PageContainer>
      <PageHeader
        title={`Olá, ${firstName}`}
        description="Acompanhe o movimento do seu estabelecimento em tempo real."
        actions={
          <>
            <span className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-3.5 text-xs font-medium text-muted-foreground">
              {updating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  Atualizando...
                </>
              ) : (
                <>
                  <CircleCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Sincronizado às {formatTime(summary.generatedAt)}
                </>
              )}
            </span>
            {canOpenOrders && (
              <Button asChild size="lg">
                <Link href="/orders?new=1">
                  <Plus />
                  Nova comanda
                </Link>
              </Button>
            )}
            {!canOpenOrders && canOpenCashier && (
              <Button asChild size="lg">
                <Link href="/cashier">
                  <Wallet />
                  Abrir caixa
                </Link>
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard
          className="xl:col-span-2"
          label="Comandas abertas"
          value={String(activeOrders)}
          helper="Comandas em andamento neste momento"
          icon={ClipboardList}
          tone="sky"
        />
        <StatCard
          className="xl:col-span-2"
          label="Comandas fechadas hoje"
          value={String(summary.closedToday)}
          helper="Fechadas e pagas no caixa hoje"
          icon={ReceiptText}
          tone="violet"
        />
        <StatCard
          className="sm:col-span-2 xl:col-span-2"
          label="Valor vendido hoje"
          value={formatCurrency(summary.revenueToday)}
          helper={`Ticket médio de hoje: ${formatCurrency(summary.averageTicketToday)}`}
          icon={CircleDollarSign}
          tone="orange"
        />
        <StatCard
          className="xl:col-span-3"
          label="Pedidos em preparo"
          value={String(preparing)}
          helper="Pedidos sendo preparados pela cozinha"
          icon={ChefHat}
          tone="amber"
        />
        <StatCard
          className="xl:col-span-3"
          label="Pedidos finalizados"
          value={String(completed)}
          helper="Pedidos prontos ou já entregues ao cliente"
          icon={CircleCheck}
          tone="emerald"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle>Comandas em andamento</CardTitle>
              <CardDescription className="mt-1.5">
                Últimas comandas abertas, atualizadas em tempo real.
              </CardDescription>
            </div>
            {canOpenOrders && (
              <Button asChild variant="outline" size="sm" className="shrink-0">
                <Link href="/orders">
                  Ver todas
                  <ArrowRight />
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {recentOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                  <ClipboardList className="h-6 w-6" />
                </span>
                <p className="mt-4 font-semibold">Nenhuma comanda em andamento</p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  Quando uma comanda for aberta, ela aparece aqui automaticamente.
                </p>
                {canOpenOrders && (
                  <Button asChild className="mt-5">
                    <Link href="/orders?new=1">
                      <Plus />
                      Abrir primeira comanda
                    </Link>
                  </Button>
                )}
              </div>
            ) : (
              <div className="divide-y">
                {recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0 sm:flex-nowrap"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-muted text-sm font-bold text-foreground">
                      {formatOrderNumber(order.number)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {order.customerName ||
                          (order.tableNumber
                            ? `Mesa ${order.tableNumber}`
                            : "Sem identificação")}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {order.items.reduce((sum, item) => sum + item.quantity, 0)}{" "}
                        {order.items.reduce((sum, item) => sum + item.quantity, 0) === 1
                          ? "item"
                          : "itens"}{" "}
                        · Aberta às {formatTime(order.createdAt)}
                        {order.attendant?.name
                          ? ` · ${order.attendant.name}`
                          : ""}
                      </p>
                    </div>
                    <div className="ml-auto flex items-center gap-3">
                      <OrderStatusBadge status={order.status} />
                      <span className="w-20 text-right text-sm font-bold">
                        {formatCurrency(order.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Visão por status</CardTitle>
              <CardDescription>
                Distribuição das comandas ativas agora.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {ACTIVE_ORDER_STATUSES.map((status) => {
                const count = statusCounts[status] ?? 0;
                const percentage =
                  activeOrders > 0 ? Math.round((count / activeOrders) * 100) : 0;

                return (
                  <div key={status}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 font-medium">
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full",
                            ORDER_STATUS_DOT_CLASSES[status],
                          )}
                        />
                        {ORDER_STATUS_LABELS[status]}
                      </span>
                      <span className="text-xs font-semibold text-muted-foreground">
                        {count} {count === 1 ? "comanda" : "comandas"}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          ORDER_STATUS_BAR_CLASSES[status],
                        )}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ações rápidas</CardTitle>
              <CardDescription>Atalhos para o dia a dia.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {canOpenOrders && (
                <Button asChild variant="outline" className="w-full justify-between">
                  <Link href="/orders">
                    <span className="flex items-center gap-2">
                      <ClipboardList className="text-primary" />
                      Gerenciar comandas
                    </span>
                    <ArrowRight />
                  </Link>
                </Button>
              )}
              {canOpenCashier && (
                <Button asChild variant="outline" className="w-full justify-between">
                  <Link href="/cashier">
                    <span className="flex items-center gap-2">
                      <Wallet className="text-primary" />
                      Ir para o caixa
                    </span>
                    <ArrowRight />
                  </Link>
                </Button>
              )}
              {canOpenReports && (
                <Button asChild variant="outline" className="w-full justify-between">
                  <Link href="/reports">
                    <span className="flex items-center gap-2">
                      <RefreshCw className="text-primary" />
                      Ver relatórios
                    </span>
                    <ArrowRight />
                  </Link>
                </Button>
              )}
              <Separator className="!my-3" />
              <p className="text-xs leading-relaxed text-muted-foreground">
                Os números desta tela são atualizados automaticamente sempre que
                uma comanda é criada, alterada ou fechada.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  );
}
