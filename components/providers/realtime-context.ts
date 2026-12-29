"use client";

import { createContext } from "react";
import type { OrderDTO } from "@/types/order";

export interface RealtimeContextValue {
  orders: OrderDTO[];
  connected: boolean;
  orderRevision: number;
  catalogRevision: number;
  usersRevision: number;
  applyOrder: (order: OrderDTO) => void;
  refreshOrders: () => Promise<void>;
}

export const RealtimeContext = createContext<RealtimeContextValue | null>(null);
