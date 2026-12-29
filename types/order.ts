export const ORDER_STATUSES = [
  "OPEN",
  "PREPARING",
  "READY",
  "DELIVERED",
  "CLOSED",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = [
  "CASH",
  "PIX",
  "DEBIT_CARD",
  "CREDIT_CARD",
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface OrderUserSummary {
  id: string;
  name: string;
}

export interface OrderItemDTO {
  id: string;
  productId: string;
  productName: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  total: number;
}

export interface OrderDTO {
  id: string;
  companyId: string;
  number: number;
  customerName: string | null;
  tableNumber: string | null;
  status: OrderStatus;
  total: number;
  version: number;
  attendant: OrderUserSummary;
  closedBy: OrderUserSummary | null;
  paymentMethod: PaymentMethod | null;
  preparingAt: string | null;
  readyAt: string | null;
  deliveredAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
}

export const ORDER_SCOPES = ["active", "closed-today", "all"] as const;

export type OrderScope = (typeof ORDER_SCOPES)[number];

export interface CreateOrderInput {
  customerName?: string | null;
  tableNumber?: string | null;
}

export interface UpdateOrderInput {
  customerName?: string | null;
  tableNumber?: string | null;
}

export interface AddOrderItemInput {
  productId: string;
  quantity: number;
  notes?: string | null;
}

export interface UpdateOrderItemInput {
  quantity?: number;
  notes?: string | null;
}
