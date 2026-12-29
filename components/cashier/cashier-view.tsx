"use client";

import { useMemo, useState } from "react";
import {
  CircleDollarSign,
  ClipboardList,
  HandPlatter,
  Wallet,
} from "lucide-react";
import { CloseOrderDialog } from "@/components/cashier/close-order-dialog";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { ProductImage } from "@/components/products/product-image";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useRealtime } from "@/hooks/use-realtime";
import { formatCurrency, formatOrderNumber, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OrderDTO } from "@/types/order";

type CashierFilter = "all" | "waiting" | "in-progress";

export function CashierView() {
  const { orders, applyOrder } = useRealtime();
  const [filter, setFilter] = useState<CashierFilter>("all");
  const [closingOrderId, setClosingOrderId] = useState<string | null>(null);

  const closingOrder = useMemo(
    () => orders.find((order) => order.id === closingOrderId) ?? null,
    [orders, closingOrderId],
  );

  const sortedOrders = useMemo(
    () =>
      [...orders].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      ),
    [orders],
  );

  const totalOpen = useMemo(
    () => sortedOrders.reduce((sum, order) => sum + order.total, 0),
    [sortedOrders],
  );

  const waitingCount = useMemo(
    () => sortedOrders.filter((order) => order.status === "DELIVERED").length,
    [sortedOrders],
  );

  const inProgressCount = sortedOrders.length - waitingCount;

  const filteredOrders = useMemo(() => {
    if (filter === "waiting") {
      return sortedOrders.filter((order) => order.status === "DELIVERED");
    }
    if (filter === "in-progress") {
      return sortedOrders.filter((order) => order.status !== "DELIVERED");
    }
    return sortedOrders;
  }, [filter, sortedOrders]);

  function handleClosed(closedOrder: OrderDTO) {
    applyOrder(closedOrder);
    setClosingOrderId(null);
  }

  const filters: Array<{
    id: CashierFilter;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "Todas", count: sortedOrders.length },
    { id: "waiting", label: "Aguardando fechamento", count: waitingCount },
    { id: "in-progress", label: "Em andamento", count: inProgressCount },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Caixa"
        description="Acompanhe as comandas abertas, receba os pagamentos e feche as comandas."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="relative overflow-hidden p-5">
          <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-sky-500/15 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Comandas abertas
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight">
                {sortedOrders.length}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Em andamento ou aguardando pagamento
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
              <ClipboardList className="h-5 w-5" />
            </span>
          </div>
        </Card>

        <Card className="relative overflow-hidden p-5">
          <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-primary/20 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Total em aberto
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-primary">
                {formatCurrency(totalOpen)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Valor total a receber
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary dark:bg-primary/15">
              <CircleDollarSign className="h-5 w-5" />
            </span>
          </div>
        </Card>

        <Card className="relative overflow-hidden p-5">
          <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-violet-500/15 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Prontas para fechar
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight">
                {waitingCount}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Pedidos já entregues ao cliente
              </p>
            </div>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet-500/12 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400">
              <HandPlatter className="h-5 w-5" />
            </span>
          </div>
        </Card>
      </div>

      <div className="mb-4 mt-6 flex flex-wrap items-center gap-2">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors",
              filter === item.id
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
            )}
          >
            {item.label}
            <span
              className={cn(
                "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                filter === item.id
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="flex min-h-[42vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 px-6 py-14 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
            <Wallet className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-tight">
            {sortedOrders.length === 0
              ? "Nenhuma comanda aberta"
              : "Nenhuma comanda neste filtro"}
          </h3>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
            {sortedOrders.length === 0
              ? "Quando o salão abrir uma comanda, ela aparece aqui automaticamente para recebimento."
              : "Escolha outro filtro para visualizar as comandas em aberto."}
          </p>
          {sortedOrders.length > 0 && (
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={() => setFilter("all")}
            >
              Ver todas as comandas
            </Button>
          )}
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {filteredOrders.map((order) => {
            const totalItems = order.items.reduce(
              (sum, item) => sum + item.quantity,
              0,
            );
            const empty = order.items.length === 0;

            return (
              <Card
                key={order.id}
                className="flex flex-col overflow-hidden animate-fade-up"
              >
                <div className="flex items-start justify-between gap-3 border-b bg-muted/25 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-2xl font-bold tracking-tight">
                        {formatOrderNumber(order.number)}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="mt-1.5 truncate text-xs text-muted-foreground">
                      {order.customerName ||
                        (order.tableNumber
                          ? `Mesa ${order.tableNumber}`
                          : "Sem identificação")}
                      {order.customerName && order.tableNumber
                        ? ` · Mesa ${order.tableNumber}`
                        : ""}{" "}
                      · Aberta às {formatTime(order.createdAt)}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg border bg-background px-2.5 py-1 text-xs font-bold text-muted-foreground">
                    {totalItems} {totalItems === 1 ? "item" : "itens"}
                  </span>
                </div>

                <CardContent className="flex-1 px-5 py-4">
                  {empty ? (
                    <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                      Nenhum item lançado nesta comanda.
                    </p>
                  ) : (
                    <ul className="max-h-48 space-y-2 overflow-y-auto pr-1 text-sm scrollbar-thin">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start justify-between gap-3"
                        >
                          <span className="flex min-w-0 items-start gap-2.5">
                            <ProductImage
                              imageUrl={item.imageUrl}
                              thumbnailUrl={item.thumbnailUrl}
                              alt={item.productName}
                              sizes="36px"
                              className="h-9 w-9 shrink-0 rounded-lg border"
                            />
                            <span className="min-w-0">
                              <span className="font-bold text-primary">
                                {item.quantity}×
                              </span>{" "}
                              <span className="font-medium">
                                {item.productName}
                              </span>
                              {item.notes && (
                                <span className="mt-0.5 block text-xs text-amber-700 dark:text-amber-400">
                                  obs: {item.notes}
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold tabular-nums">
                            {formatCurrency(item.total)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>

                <div className="border-t bg-muted/25 p-5">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-muted-foreground">
                      Total da comanda
                    </span>
                    <span className="text-2xl font-bold tracking-tight">
                      {formatCurrency(order.total)}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="lg"
                    className="h-12 w-full text-base"
                    disabled={empty}
                    onClick={() => setClosingOrderId(order.id)}
                  >
                    <Wallet className="h-5 w-5" />
                    Fechar comanda
                  </Button>
                  {empty && (
                    <p className="mt-2 text-center text-xs text-muted-foreground">
                      Adicione itens no salão antes de fechar.
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CloseOrderDialog
        order={closingOrder}
        onOpenChange={(open) => {
          if (!open) setClosingOrderId(null);
        }}
        onClosed={handleClosed}
      />
    </PageContainer>
  );
}
