"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";
import { RealtimeContext } from "@/components/providers/realtime-context";
import {
  REALTIME_EVENTS,
  type CatalogEventPayload,
  type OrderEventPayload,
  type UsersEventPayload,
} from "@/lib/realtime";
import { ApiClientError } from "@/services/api-client";
import { ordersService } from "@/services/orders.service";
import type { OrderDTO } from "@/types/order";

interface RealtimeProviderProps {
  initialOrders: OrderDTO[];
  children: ReactNode;
}

function sortOrders(orders: OrderDTO[]): OrderDTO[] {
  return [...orders].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

export function RealtimeProvider({ initialOrders, children }: RealtimeProviderProps) {
  const [orders, setOrders] = useState<OrderDTO[]>(() => sortOrders(initialOrders));
  const [connected, setConnected] = useState(false);
  const [orderRevision, setOrderRevision] = useState(0);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [usersRevision, setUsersRevision] = useState(0);

  const socketRef = useRef<Socket | null>(null);
  const fetchSequence = useRef(0);

  const applyOrder = useCallback((incoming: OrderDTO) => {
    setOrders((previous) => {
      if (incoming.status === "CLOSED") {
        return previous.filter((order) => order.id !== incoming.id);
      }

      const index = previous.findIndex((order) => order.id === incoming.id);
      if (index === -1) {
        return sortOrders([...previous, incoming]);
      }

      const existing = previous[index];
      if (incoming.version <= existing.version) {
        return previous;
      }

      const next = [...previous];
      next[index] = incoming;
      return sortOrders(next);
    });
    setOrderRevision((value) => value + 1);
  }, []);

  const refreshOrders = useCallback(async () => {
    const sequence = ++fetchSequence.current;
    const startedAt = Date.now();

    try {
      const fresh = await ordersService.list("active");
      if (sequence !== fetchSequence.current) return;

      setOrders((previous) => {
        const previousMap = new Map(previous.map((order) => [order.id, order]));
        const freshIds = new Set(fresh.map((order) => order.id));
        const merged: OrderDTO[] = [];

        for (const incoming of fresh) {
          const existing = previousMap.get(incoming.id);
          if (existing && existing.version > incoming.version) {
            merged.push(existing);
            continue;
          }
          if (
            !existing &&
            new Date(incoming.updatedAt).getTime() < startedAt
          ) {
            continue;
          }
          merged.push(incoming);
        }

        for (const existing of previous) {
          if (freshIds.has(existing.id)) continue;
          if (new Date(existing.createdAt).getTime() >= startedAt) {
            merged.push(existing);
          }
        }

        return sortOrders(merged);
      });
      setOrderRevision((value) => value + 1);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) return;
      console.error("[realtime] Não foi possível sincronizar as comandas:", error);
    }
  }, []);

  useEffect(() => {
    const socket = io({
      path: "/socket.io",
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 700,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    const handleConnect = () => {
      setConnected(true);
      void refreshOrders();
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleConnectError = (error: Error) => {
      setConnected(false);
      if (error.message === "unauthorized") {
        const next = encodeURIComponent(
          `${window.location.pathname}${window.location.search}`,
        );
        window.location.assign(`/login?next=${next}`);
      }
    };

    const handleOrderEvent = (payload: OrderEventPayload) => {
      applyOrder(payload.order);
    };

    const handleOrderClosed = (payload: OrderEventPayload) => {
      setOrders((previous) =>
        previous.filter((order) => order.id !== payload.order.id),
      );
      setOrderRevision((value) => value + 1);
    };

    const handleCatalogUpdated = (_payload: CatalogEventPayload) => {
      setCatalogRevision((value) => value + 1);
    };

    const handleUsersUpdated = (_payload: UsersEventPayload) => {
      setUsersRevision((value) => value + 1);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on(REALTIME_EVENTS.ORDER_CREATED, handleOrderEvent);
    socket.on(REALTIME_EVENTS.ORDER_UPDATED, handleOrderEvent);
    socket.on(REALTIME_EVENTS.ORDER_CLOSED, handleOrderClosed);
    socket.on(REALTIME_EVENTS.CATALOG_UPDATED, handleCatalogUpdated);
    socket.on(REALTIME_EVENTS.USERS_UPDATED, handleUsersUpdated);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off(REALTIME_EVENTS.ORDER_CREATED, handleOrderEvent);
      socket.off(REALTIME_EVENTS.ORDER_UPDATED, handleOrderEvent);
      socket.off(REALTIME_EVENTS.ORDER_CLOSED, handleOrderClosed);
      socket.off(REALTIME_EVENTS.CATALOG_UPDATED, handleCatalogUpdated);
      socket.off(REALTIME_EVENTS.USERS_UPDATED, handleUsersUpdated);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [applyOrder, refreshOrders]);

  useEffect(() => {
    const handleOnline = () => {
      const socket = socketRef.current;
      if (socket && !socket.connected) {
        socket.connect();
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, []);

  const value = useMemo(
    () => ({
      orders,
      connected,
      orderRevision,
      catalogRevision,
      usersRevision,
      applyOrder,
      refreshOrders,
    }),
    [
      orders,
      connected,
      orderRevision,
      catalogRevision,
      usersRevision,
      applyOrder,
      refreshOrders,
    ],
  );

  return (
    <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>
  );
}
