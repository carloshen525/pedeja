"use client";

import { createContext } from "react";
import type { SessionUser } from "@/types/user";

export const SessionContext = createContext<SessionUser | null>(null);
