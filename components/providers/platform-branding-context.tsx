"use client";

import { createContext } from "react";
import type { PublicBrandingDTO } from "@/types/admin";

export interface PlatformBrandingContextValue extends PublicBrandingDTO {
  refreshBranding: () => Promise<void>;
}

export const PlatformBrandingContext =
  createContext<PlatformBrandingContextValue | null>(null);
