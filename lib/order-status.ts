import type { OrderStatus } from "@/types/order";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  OPEN: "Aberta",
  PREPARING: "Em preparo",
  READY: "Pronta",
  DELIVERED: "Entregue",
  CLOSED: "Fechada",
};

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "OPEN",
  "PREPARING",
  "READY",
  "DELIVERED",
];

export const ORDER_FLOW: OrderStatus[] = [
  "OPEN",
  "PREPARING",
  "READY",
  "DELIVERED",
  "CLOSED",
];

export const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  OPEN: "PREPARING",
  PREPARING: "READY",
  READY: "DELIVERED",
};

export const ORDER_STATUS_ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  OPEN: "Iniciar preparo",
  PREPARING: "Marcar como pronta",
  READY: "Marcar como entregue",
};

export const ORDER_STATUS_ACTION_HINTS: Partial<Record<OrderStatus, string>> = {
  OPEN: "Envia o pedido para a tela da cozinha.",
  PREPARING: "Avisa que o pedido está pronto para ser servido.",
  READY: "Confirma que o pedido chegou ao cliente.",
  DELIVERED: "Aguardando o fechamento no caixa.",
};

export const ORDER_STATUS_BADGE_CLASSES: Record<OrderStatus, string> = {
  OPEN: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
  PREPARING:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  READY:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  DELIVERED:
    "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300",
  CLOSED:
    "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

export const ORDER_STATUS_DOT_CLASSES: Record<OrderStatus, string> = {
  OPEN: "bg-sky-500",
  PREPARING: "bg-amber-500",
  READY: "bg-emerald-500",
  DELIVERED: "bg-violet-500",
  CLOSED: "bg-zinc-400",
};

export const ORDER_STATUS_BAR_CLASSES: Record<OrderStatus, string> = {
  OPEN: "bg-sky-500",
  PREPARING: "bg-amber-500",
  READY: "bg-emerald-500",
  DELIVERED: "bg-violet-500",
  CLOSED: "bg-zinc-500",
};

export function orderStatusLabel(status: OrderStatus | string): string {
  return ORDER_STATUS_LABELS[status as OrderStatus] ?? status;
}
