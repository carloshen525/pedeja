"use client";

import { useContext } from "react";
import {
  AdminRealtimeContext,
  type AdminRealtimeContextValue,
} from "@/components/admin/admin-realtime-context";

export function useAdminRealtime(): AdminRealtimeContextValue {
  const context = useContext(AdminRealtimeContext);
  if (!context) {
    throw new Error(
      "useAdminRealtime deve ser usado dentro de AdminRealtimeProvider.",
    );
  }
  return context;
}
