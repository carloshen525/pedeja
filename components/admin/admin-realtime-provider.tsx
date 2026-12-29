"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { io } from "socket.io-client";
import { AdminRealtimeContext } from "@/components/admin/admin-realtime-context";

export function AdminRealtimeProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [activityRevision, setActivityRevision] = useState(0);

  useEffect(() => {
    const socket = io({
      path: "/socket.io",
      withCredentials: true,
      auth: { mode: "admin" },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 5000,
    });

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);
    const handleConnectError = (error: Error) => {
      setConnected(false);
      if (error.message === "unauthorized") {
        window.location.assign("/admin/login");
      }
    };
    const handleActivity = () => {
      setActivityRevision((value) => value + 1);
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("admin:activity", handleActivity);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("admin:activity", handleActivity);
      socket.disconnect();
    };
  }, []);

  const value = useMemo(
    () => ({ connected, activityRevision }),
    [connected, activityRevision],
  );

  return (
    <AdminRealtimeContext.Provider value={value}>
      {children}
    </AdminRealtimeContext.Provider>
  );
}
