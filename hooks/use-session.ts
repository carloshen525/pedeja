"use client";

import { useContext } from "react";
import { SessionContext } from "@/components/providers/session-context";
import type { SessionUser } from "@/types/user";

export function useSession(): SessionUser {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error("useSession deve ser usado dentro de SessionProvider.");
  }
  return session;
}
