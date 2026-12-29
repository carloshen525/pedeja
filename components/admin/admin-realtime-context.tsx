"use client";

import { createContext } from "react";

export interface AdminRealtimeContextValue {
  connected: boolean;
  activityRevision: number;
}

export const AdminRealtimeContext = createContext<AdminRealtimeContextValue | null>(
  null,
);
