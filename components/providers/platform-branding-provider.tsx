"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { PlatformBrandingContext } from "@/components/providers/platform-branding-context";
import { hexToHslTriple } from "@/lib/colors";
import { APP_NAME } from "@/lib/constants";
import { apiRequest } from "@/services/api-client";
import type { PublicBrandingDTO } from "@/types/admin";

const DEFAULT_BRANDING: PublicBrandingDTO = {
  platformName: APP_NAME,
  logoUrl: null,
  primaryColor: "#f97316",
  accentColor: "#f59e0b",
  generalInfo: null,
  supportEmail: null,
  supportPhone: null,
};

export function PlatformBrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<PublicBrandingDTO>(DEFAULT_BRANDING);
  const previousName = useRef(APP_NAME);

  const refreshBranding = useCallback(async () => {
    try {
      const response = await apiRequest<{ branding: PublicBrandingDTO }>(
        "/api/platform/branding",
      );
      setBranding(response.branding);
    } catch (error) {
      console.error("[branding] Não foi possível carregar a identidade da plataforma:", error);
    }
  }, []);

  useEffect(() => {
    void refreshBranding();
  }, [refreshBranding]);

  useEffect(() => {
    const root = document.documentElement;
    const primary = hexToHslTriple(branding.primaryColor);
    if (primary) {
      root.style.setProperty("--primary", primary);
      root.style.setProperty("--ring", primary);
    }
    const accent = hexToHslTriple(branding.accentColor);
    if (accent) {
      root.style.setProperty("--brand-accent", accent);
    }

    if (branding.platformName && previousName.current !== branding.platformName) {
      document.title = document.title.replace(
        previousName.current,
        branding.platformName,
      );
      previousName.current = branding.platformName;
    }
  }, [branding]);

  const value = useMemo(
    () => ({ ...branding, refreshBranding }),
    [branding, refreshBranding],
  );

  return (
    <PlatformBrandingContext.Provider value={value}>
      {children}
    </PlatformBrandingContext.Provider>
  );
}
