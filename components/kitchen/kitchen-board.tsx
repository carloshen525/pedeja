"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  ChefHat,
  Clock,
  Flame,
  Loader2,
  StickyNote,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { ProductImage } from "@/components/products/product-image";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { useRealtime } from "@/hooks/use-realtime";
import {
  formatElapsed,
  formatOrderNumber,
  formatTime,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { ordersService } from "@/services/orders.service";
import type { OrderDTO } from "@/types/order";

export function KitchenBoard() {
  const { orders, applyOrder } = useRealtime();
  const now = useNow(30000);
  const [pendingIds, setPendingIds] = useState<Set<string>>(() => new Set());
  const pendingRef = useRef<Set<string>>(new Set());

  const preparingOrders = useMemo(
    () =>
      orders
        .filter((order) => order.status === "PREPARING")
        .sort((a, b) => {
          const aTime = new Date(a.preparingAt ?? a.createdAt).getTime();
          const bTime = new Date(b.preparingAt ?? b.createdAt).getTime();
          return aTime - bTime;
        }),
    [orders],
  );

  function markPending(orderId: string, pending: boolean) {
    if (pending) {
      pendingRef.current.add(orderId);
    } else {
      pendingRef.current.delete(orderId);
    }
    setPendingIds(new Set(pendingRef.current));
  }

  async function handleOrderReady(order: OrderDTO) {
    if (pendingRef.current.has(order.id)) return;

    markPending(order.id, true);
    try {
      const updated = await ordersService.updateStatus(order.id, "READY");
      applyOrder(updated);
      toast.success(`Comanda ${formatOrderNumber(order.number)} está pronta!`, {
        description: "O pedido saiu da tela da cozinha e foi avisado no salão.",
      });
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível marcar o pedido como pronto.",
      );
      markPending(order.id, false);
    }
  }

  return (
    <PageContainer className="max-w-[1800px]">
      <PageHeader
        title="Pedidos em preparo"
        description="Os pedidos aparecem aqui ao iniciar o preparo e saem da tela assim que ficam prontos."
        actions={
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-11 items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 text-sm font-bold text-amber-800 dark:text-amber-300">
              <Flame className="h-4 w-4" />
              {preparingOrders.length} em preparo
            </span>
            <span className="inline-flex h-11 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-bold tabular-nums text-foreground">
              <Clock className="h-4 w-4 text-muted-foreground" />
              {now ? formatTime(new Date(now)) : "--:--"}
            </span>
          </div>
        }
      />

      {preparingOrders.length === 0 ? (
        <div className="relative flex min-h-[55vh] flex-col items-center justify-center overflow-hidden rounded-3xl border border-dashed bg-card/60 px-6 py-16 text-center">
          <div className="pointer-events-none absolute inset-0 bg-dots-pattern opacity-50 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
          <div className="relative">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-orange-500 via-primary to-amber-500 text-white shadow-xl shadow-primary/25">
              <ChefHat className="h-9 w-9" />
            </span>
            <h3 className="mt-6 text-2xl font-bold tracking-tight">
              Tudo em dia na cozinha
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              Nenhum pedido em preparo no momento. Quando o salão iniciar um
              preparo, o pedido aparece aqui automaticamente.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {preparingOrders.map((order) => {
            const pending = pendingIds.has(order.id);
            const totalItems = order.items.reduce(
              (sum, item) => sum + item.quantity,
              0,
            );
            const elapsedReference = order.preparingAt ?? order.createdAt;

            return (
              <article
                key={order.id}
                className="flex flex-col overflow-hidden rounded-3xl border-2 border-amber-500/25 bg-card shadow-soft transition-shadow hover:shadow-md animate-fade-up"
              >
                <header className="flex items-start justify-between gap-3 border-b border-amber-500/20 bg-amber-500/[0.07] px-5 py-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-400">
                      Comanda
                    </p>
                    <p className="mt-1 text-4xl font-black leading-none tracking-tight">
                      {formatOrderNumber(order.number)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 text-right">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1 text-xs font-bold text-zinc-950">
                      <Flame className="h-3.5 w-3.5" />
                      Em preparo
                    </span>
                    <p className="text-xs font-medium text-muted-foreground">
                      Pedido às {formatTime(order.createdAt)}
                    </p>
                    {now !== null && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                          now - new Date(elapsedReference).getTime() >
                            15 * 60 * 1000
                            ? "bg-destructive/10 text-destructive"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        <Clock className="h-3 w-3" />
                        {formatElapsed(elapsedReference, now)}
                      </span>
                    )}
                  </div>
                </header>

                {(order.customerName || order.tableNumber) && (
                  <div className="flex flex-wrap items-center gap-2 px-5 pt-4">
                    {order.customerName && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-semibold">
                        <UserRound className="h-3.5 w-3.5 text-muted-foreground" />
                        {order.customerName}
                      </span>
                    )}
                    {order.tableNumber && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-semibold">
                        <UtensilsCrossed className="h-3.5 w-3.5 text-muted-foreground" />
                        Mesa {order.tableNumber}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex-1 space-y-3.5 px-5 py-4">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-start gap-3">
                      <ProductImage
                        imageUrl={item.imageUrl}
                        thumbnailUrl={item.thumbnailUrl}
                        alt={item.productName}
                        sizes="56px"
                        className="h-14 w-14 shrink-0 rounded-xl border"
                      />
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-lg font-black text-zinc-950 shadow-sm">
                        {item.quantity}
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <p className="text-lg font-bold leading-snug">
                          {item.productName}
                        </p>
                        {item.notes && (
                          <div className="mt-1.5 flex items-start gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-sm font-semibold leading-snug text-amber-900 dark:text-amber-200">
                            <StickyNote className="mt-0.5 h-4 w-4 shrink-0" />
                            <span className="whitespace-pre-line break-words">
                              {item.notes}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <footer className="border-t bg-muted/20 p-4">
                  <p className="mb-2.5 text-center text-xs font-medium text-muted-foreground">
                    {totalItems} {totalItems === 1 ? "item" : "itens"} nesta
                    comanda
                  </p>
                  <Button
                    type="button"
                    variant="success"
                    size="xl"
                    className="h-14 w-full text-base shadow-md shadow-emerald-600/20"
                    disabled={pending}
                    onClick={() => void handleOrderReady(order)}
                  >
                    {pending ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Finalizando...
                      </>
                    ) : (
                      <>
                        <Check className="h-5 w-5" />
                        Pedido pronto
                      </>
                    )}
                  </Button>
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
