"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CircleCheck,
  CircleUserRound,
  Clock,
  HandPlatter,
  Loader2,
  Pencil,
  Plus,
  Send,
  ShoppingBag,
  StickyNote,
  UserRound,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { EditOrderDialog } from "@/components/orders/edit-order-dialog";
import { NoteDialog } from "@/components/orders/note-dialog";
import { OrderItemRow } from "@/components/orders/order-item-row";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatOrderNumber, formatTime } from "@/lib/format";
import {
  NEXT_ORDER_STATUS,
  ORDER_FLOW,
  ORDER_STATUS_ACTION_HINTS,
  ORDER_STATUS_ACTION_LABELS,
  ORDER_STATUS_LABELS,
} from "@/lib/order-status";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { ordersService } from "@/services/orders.service";
import type { OrderDTO, OrderItemDTO, OrderStatus } from "@/types/order";

interface OrderDetailProps {
  order: OrderDTO;
  onBack: () => void;
  onOpenCatalog: () => void;
  onOrderUpdated: (order: OrderDTO) => void;
}

function StatusActionIcon({ status }: { status: OrderStatus }) {
  if (status === "OPEN") return <Send className="h-5 w-5" />;
  if (status === "PREPARING") return <CircleCheck className="h-5 w-5" />;
  if (status === "READY") return <HandPlatter className="h-5 w-5" />;
  return null;
}

export function OrderDetail({
  order,
  onBack,
  onOpenCatalog,
  onOrderUpdated,
}: OrderDetailProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [noteItem, setNoteItem] = useState<OrderItemDTO | null>(null);
  const [pendingStatus, setPendingStatus] = useState(false);
  const [pendingItems, setPendingItems] = useState<Set<string>>(() => new Set());
  const pendingItemsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    pendingItemsRef.current = new Set();
    setPendingItems(new Set());
    setPendingStatus(false);
    setEditOpen(false);
    setNoteItem(null);
  }, [order.id]);

  const nextStatus = NEXT_ORDER_STATUS[order.status];
  const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const currentFlowIndex = ORDER_FLOW.indexOf(order.status);
  const blockedByEmptyOrder = order.status === "OPEN" && order.items.length === 0;
  const canAdvance = Boolean(nextStatus) && !blockedByEmptyOrder;
  const actionLabel = ORDER_STATUS_ACTION_LABELS[order.status];
  const actionHint = ORDER_STATUS_ACTION_HINTS[order.status];

  function markItemPending(itemId: string, pending: boolean) {
    if (pending) {
      pendingItemsRef.current.add(itemId);
    } else {
      pendingItemsRef.current.delete(itemId);
    }
    setPendingItems(new Set(pendingItemsRef.current));
  }

  async function handleAdvanceStatus() {
    if (!nextStatus || pendingStatus) return;
    if (blockedByEmptyOrder) {
      toast.error("Adicione itens antes de iniciar o preparo.");
      return;
    }

    setPendingStatus(true);
    try {
      const updated = await ordersService.updateStatus(order.id, nextStatus);
      onOrderUpdated(updated);
      toast.success(
        `Comanda ${formatOrderNumber(order.number)} atualizada para "${ORDER_STATUS_LABELS[nextStatus]}".`,
      );
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível atualizar o status da comanda.",
      );
    } finally {
      setPendingStatus(false);
    }
  }

  async function handleQuantityChange(item: OrderItemDTO, delta: number) {
    const nextQuantity = item.quantity + delta;
    if (nextQuantity < 1 || nextQuantity > 999) return;
    if (pendingItemsRef.current.has(item.id)) return;

    markItemPending(item.id, true);
    try {
      const updated = await ordersService.updateItem(order.id, item.id, {
        quantity: nextQuantity,
      });
      onOrderUpdated(updated);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível alterar a quantidade.",
      );
    } finally {
      markItemPending(item.id, false);
    }
  }

  async function handleRemoveItem(item: OrderItemDTO) {
    if (pendingItemsRef.current.has(item.id)) return;

    markItemPending(item.id, true);
    try {
      const updated = await ordersService.removeItem(order.id, item.id);
      onOrderUpdated(updated);
      toast.success(`${item.productName} removido da comanda.`);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível remover o item.",
      );
    } finally {
      markItemPending(item.id, false);
    }
  }

  const primaryIdentity =
    order.customerName || (order.tableNumber ? `Mesa ${order.tableNumber}` : "Sem identificação");
  const showSeparateTable = Boolean(order.customerName && order.tableNumber);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-soft">
      <div className="shrink-0 border-b p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="-ml-2 shrink-0 xl:hidden"
              onClick={onBack}
              aria-label="Voltar para a lista de comandas"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-2xl font-bold leading-none tracking-tight">
                  {formatOrderNumber(order.number)}
                </h3>
                <OrderStatusBadge status={order.status} />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                  <UserRound className="h-3.5 w-3.5 text-muted-foreground" />
                  {primaryIdentity}
                </span>
                {showSeparateTable && (
                  <span className="inline-flex items-center gap-1.5">
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    Mesa {order.tableNumber}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  Aberta às {formatTime(order.createdAt)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CircleUserRound className="h-3.5 w-3.5" />
                  {order.attendant.name}
                </span>
              </div>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => setEditOpen(true)}
          >
            <Pencil />
            <span className="hidden sm:inline">Editar</span>
          </Button>
        </div>

        <div className="relative mt-4">
          <div className="absolute left-[10%] right-[10%] top-[9px] h-0.5 rounded-full bg-border" />
          <div
            className="absolute left-[10%] top-[9px] h-0.5 rounded-full bg-primary transition-all duration-500"
            style={{
              width: `${(Math.max(currentFlowIndex, 0) / (ORDER_FLOW.length - 1)) * 80}%`,
            }}
          />
          <div className="relative grid grid-cols-5">
            {ORDER_FLOW.map((status, index) => {
              const done = index < currentFlowIndex;
              const current = index === currentFlowIndex;

              return (
                <div
                  key={status}
                  className="flex flex-col items-center gap-1.5 text-center"
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition-colors",
                      (done || current) && "bg-primary text-primary-foreground",
                      current && "ring-4 ring-primary/20",
                      !done && !current && "bg-muted text-muted-foreground",
                    )}
                  >
                    {done ? <Check className="h-3 w-3" /> : index + 1}
                  </span>
                  <span
                    className={cn(
                      "text-[10px] leading-tight sm:text-[11px]",
                      current
                        ? "font-semibold text-foreground"
                        : "font-medium text-muted-foreground",
                    )}
                  >
                    {ORDER_STATUS_LABELS[status]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 scrollbar-thin sm:p-5">
        {order.items.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/20 p-6 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ShoppingBag className="h-6 w-6" />
            </span>
            <p className="mt-3 font-semibold">Comanda vazia</p>
            <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground">
              <span className="hidden xl:inline">
                Escolha os produtos no catálogo ao lado para montar o pedido.
              </span>
              <span className="xl:hidden">
                Toque em &ldquo;Adicionar produtos&rdquo; para lançar os itens.
              </span>
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4 xl:hidden"
              onClick={onOpenCatalog}
            >
              <Plus />
              Adicionar produtos
            </Button>
          </div>
        ) : (
          <>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Itens da comanda
              </p>
              <span className="text-xs font-medium text-muted-foreground">
                {totalItems} {totalItems === 1 ? "item" : "itens"}
              </span>
            </div>
            <div className="space-y-2.5">
              {order.items.map((item) => (
                <OrderItemRow
                  key={item.id}
                  item={item}
                  pending={pendingItems.has(item.id)}
                  onDecrease={() => void handleQuantityChange(item, -1)}
                  onIncrease={() => void handleQuantityChange(item, 1)}
                  onRemove={() => void handleRemoveItem(item)}
                  onEditNote={() => setNoteItem(item)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="shrink-0 space-y-3 border-t bg-muted/25 p-4 sm:p-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Total da comanda
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {order.items.length === 0
                ? "Nenhum item lançado"
                : `${totalItems} ${totalItems === 1 ? "item" : "itens"} · ${order.items.length} ${order.items.length === 1 ? "produto" : "produtos"}`}
            </p>
          </div>
          <p className="text-2xl font-bold tracking-tight sm:text-3xl">
            {formatCurrency(order.total)}
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
          {nextStatus && actionLabel ? (
            <Button
              type="button"
              size="lg"
              className="h-12 w-full text-base"
              disabled={!canAdvance || pendingStatus}
              title={
                blockedByEmptyOrder
                  ? "Adicione ao menos um item antes de iniciar o preparo."
                  : actionHint
              }
              onClick={() => void handleAdvanceStatus()}
            >
              {pendingStatus ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <StatusActionIcon status={order.status} />
              )}
              {pendingStatus ? "Atualizando..." : actionLabel}
            </Button>
          ) : order.status === "DELIVERED" ? (
            <div className="flex items-center justify-center gap-2 rounded-xl border border-violet-500/25 bg-violet-500/10 px-3 py-3 text-sm font-semibold text-violet-700 dark:text-violet-300">
              <Clock className="h-4 w-4" />
              Aguardando fechamento no caixa
            </div>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-12 w-full text-base xl:hidden"
            onClick={onOpenCatalog}
          >
            <Plus />
            Adicionar produtos
          </Button>
        </div>

        {nextStatus && blockedByEmptyOrder && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <StickyNote className="h-3.5 w-3.5 shrink-0" />
            Adicione ao menos um item para enviar a comanda ao preparo.
          </p>
        )}
      </div>

      <EditOrderDialog
        order={order}
        open={editOpen}
        onOpenChange={setEditOpen}
        onUpdated={onOrderUpdated}
      />
      <NoteDialog
        orderId={order.id}
        item={noteItem}
        onOpenChange={(open) => {
          if (!open) setNoteItem(null);
        }}
        onUpdated={onOrderUpdated}
      />
    </div>
  );
}
