"use client";

import { ClipboardList, Plus } from "lucide-react";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatOrderNumber, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OrderDTO } from "@/types/order";

interface OrderListProps {
  orders: OrderDTO[];
  selectedOrderId: string | null;
  onSelect: (orderId: string) => void;
  onNewOrder: () => void;
}

export function OrderList({
  orders,
  selectedOrderId,
  onSelect,
  onNewOrder,
}: OrderListProps) {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-soft">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-3.5">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">Comandas ativas</h3>
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/10 px-1.5 text-[11px] font-bold text-primary">
            {orders.length}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onNewOrder}
          aria-label="Nova comanda"
          title="Nova comanda"
          className="text-primary hover:bg-primary/10"
        >
          <Plus />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2.5 scrollbar-thin">
        {orders.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <ClipboardList className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold">Nenhuma comanda ativa</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Abra a primeira comanda para começar a lançar pedidos.
            </p>
            <Button type="button" size="sm" className="mt-4" onClick={onNewOrder}>
              <Plus />
              Nova comanda
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            {orders.map((order) => {
              const selected = order.id === selectedOrderId;
              const itemCount = order.items.reduce(
                (sum, item) => sum + item.quantity,
                0,
              );

              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelect(order.id)}
                  aria-pressed={selected}
                  className={cn(
                    "group w-full rounded-xl border p-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary/60 bg-primary/[0.06] shadow-sm ring-1 ring-primary/25"
                      : "border-transparent bg-muted/35 hover:border-border hover:bg-muted/70",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "flex h-10 min-w-10 items-center justify-center rounded-xl px-2 text-sm font-bold tracking-tight transition-colors",
                        selected
                          ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                          : "bg-background text-foreground shadow-sm ring-1 ring-border",
                      )}
                    >
                      {formatOrderNumber(order.number)}
                    </span>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <div className="mt-2.5 flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold leading-tight">
                        {order.customerName ||
                          (order.tableNumber
                            ? `Mesa ${order.tableNumber}`
                            : "Sem identificação")}
                      </p>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">
                        {itemCount} {itemCount === 1 ? "item" : "itens"} ·{" "}
                        {formatTime(order.createdAt)}
                        {order.customerName && order.tableNumber
                          ? ` · Mesa ${order.tableNumber}`
                          : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold text-foreground">
                      {formatCurrency(order.total)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
