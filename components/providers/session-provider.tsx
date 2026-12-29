"use client";

import type { ReactNode } from "react";
import { SessionContext } from "@/components/providers/session-context";
import type { SessionUser } from "@/types/user";

interface SessionProviderProps {
  user: SessionUser;
  children: ReactNode;
}

export function SessionProvider({ user, children }: SessionProviderProps) {
  return (
    <SessionContext.Provider value={user}>{children}</SessionContext.Provider>
  );
}
