"use client";

import { useContext } from "react";
import {
  PlatformBrandingContext,
  type PlatformBrandingContextValue,
} from "@/components/providers/platform-branding-context";

export function usePlatformBranding(): PlatformBrandingContextValue {
  const context = useContext(PlatformBrandingContext);
  if (!context) {
    throw new Error(
      "usePlatformBranding deve ser usado dentro de PlatformBrandingProvider.",
    );
  }
  return context;
}
