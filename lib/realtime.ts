import type { OrderDTO } from "@/types/order";

export const REALTIME_EVENTS = {
  ORDER_CREATED: "order:created",
  ORDER_UPDATED: "order:updated",
  ORDER_CLOSED: "order:closed",
  CATALOG_UPDATED: "catalog:updated",
  USERS_UPDATED: "users:updated",
} as const;

export type RealtimeEvent = (typeof REALTIME_EVENTS)[keyof typeof REALTIME_EVENTS];

export interface OrderEventPayload {
  order: OrderDTO;
}

export interface CatalogEventPayload {
  entity: "product" | "category";
  action: "created" | "updated" | "deleted";
}

export interface UsersEventPayload {
  action: "created" | "updated";
}
