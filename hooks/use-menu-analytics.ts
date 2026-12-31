"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicMenuAnalyticsDTO, PublicMenuProductDTO } from "@/types/menu";
import type { MenuEventName } from "@/types/marketing";

type ConsentState = "pending" | "accepted" | "rejected";

interface FbqFunction {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[][];
  loaded?: boolean;
  version?: string;
  push?: unknown;
}

type AnalyticsWindow = Window & {
  fbq?: FbqFunction;
  _fbq?: FbqFunction;
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  clarity?: ((...args: unknown[]) => void) & { q?: unknown[][] };
};

function generateEventId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${random}`;
}

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : undefined;
}

function loadScript(id: string, src: string): HTMLScriptElement {
  const existing = document.getElementById(id) as HTMLScriptElement | null;
  if (existing) return existing;
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
  return script;
}

function initMetaPixel(analyticsWindow: AnalyticsWindow, pixelId: string): void {
  if (!analyticsWindow.fbq) {
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else (fbq.queue = fbq.queue ?? []).push(args);
    } as FbqFunction;
    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.push = fbq;
    analyticsWindow.fbq = fbq;
    analyticsWindow._fbq = fbq;
  }
  loadScript("meta-pixel-script", "https://connect.facebook.net/en_US/fbevents.js");
  analyticsWindow.fbq("init", pixelId);
}

function initGtm(analyticsWindow: AnalyticsWindow, gtmId: string): void {
  analyticsWindow.dataLayer = analyticsWindow.dataLayer ?? [];
  analyticsWindow.dataLayer.push({
    "gtm.start": Date.now(),
    event: "gtm.js",
  });
  loadScript(
    "menu-gtm-script",
    `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`,
  );

  if (!document.getElementById("menu-gtm-noscript")) {
    const noscript = document.createElement("noscript");
    noscript.id = "menu-gtm-noscript";
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId)}`;
    iframe.height = "0";
    iframe.width = "0";
    iframe.style.display = "none";
    iframe.style.visibility = "hidden";
    noscript.appendChild(iframe);
    document.body.appendChild(noscript);
  }
}

function initGtag(
  analyticsWindow: AnalyticsWindow,
  ga4Id: string | null,
  adsId: string | null,
): void {
  const primaryId = ga4Id || adsId;
  if (!primaryId) return;

  loadScript(
    "menu-gtag-script",
    `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryId)}`,
  );
  analyticsWindow.dataLayer = analyticsWindow.dataLayer ?? [];
  analyticsWindow.gtag =
    analyticsWindow.gtag ??
    function gtag(...args: unknown[]) {
      analyticsWindow.dataLayer?.push(args);
    };
  analyticsWindow.gtag("js", new Date());
  if (ga4Id) {
    analyticsWindow.gtag("config", ga4Id, { send_page_view: true });
  }
  if (adsId) {
    analyticsWindow.gtag("config", adsId);
  }
}

function initClarity(analyticsWindow: AnalyticsWindow, projectId: string): void {
  if (!analyticsWindow.clarity) {
    const clarity = function (...args: unknown[]) {
      (clarity.q = clarity.q ?? []).push(args);
    } as ((...args: unknown[]) => void) & { q?: unknown[][] };
    analyticsWindow.clarity = clarity;
  }
  loadScript("menu-clarity-script", `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`);
}

export interface MenuAnalyticsApi {
  consent: ConsentState;
  consentReady: boolean;
  consentRequired: boolean;
  acceptConsent: () => void;
  rejectConsent: () => void;
  trackViewContent: (product: PublicMenuProductDTO) => void;
  trackSearch: (term: string) => void;
  trackContact: (source?: string) => void;
  trackGenerateLead: (source?: string) => void;
  /** Estrutura pronta para conversões futuras do Google Ads. */
  trackGoogleAdsConversion: (sendTo?: string, params?: Record<string, unknown>) => void;
}

export function useMenuAnalytics(
  analytics: PublicMenuAnalyticsDTO,
  slug: string,
  companyName: string,
): MenuAnalyticsApi {
  const hasAnalytics = Boolean(
    (analytics.metaPixel.enabled && analytics.metaPixel.pixelId) ||
      analytics.capiEnabled ||
      analytics.gtmId ||
      analytics.ga4MeasurementId ||
      analytics.googleAdsId ||
      analytics.clarityProjectId,
  );
  const consentRequired = analytics.requireConsent && hasAnalytics;
  const storageKey = `pedeja_menu_consent_${slug}`;

  const [consent, setConsent] = useState<ConsentState>(
    consentRequired ? "pending" : "accepted",
  );
  const [consentReady, setConsentReady] = useState(!consentRequired);

  const initializedRef = useRef(false);
  const viewedProductsRef = useRef<Set<string>>(new Set());

  const allowed = consent === "accepted";

  useEffect(() => {
    if (!consentRequired) {
      setConsent("accepted");
      setConsentReady(true);
      return;
    }
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(storageKey);
    } catch {
      stored = null;
    }
    setConsent(stored === "accepted" || stored === "rejected" ? stored : "pending");
    setConsentReady(true);
  }, [consentRequired, storageKey]);

  const dispatch = useCallback(
    (
      eventName: MenuEventName,
      metaData: Record<string, unknown>,
      gaEventName: string,
      gaParams: Record<string, unknown>,
      eventId: string,
      skipGaPageView = false,
    ) => {
      if (!allowed) return;

      const analyticsWindow = window as AnalyticsWindow;

      if (analytics.metaPixel.enabled && analytics.metaPixel.pixelId && analyticsWindow.fbq) {
        analyticsWindow.fbq("track", eventName, metaData, { eventID: eventId });
      }

      if (analytics.ga4MeasurementId && analyticsWindow.gtag && !skipGaPageView) {
        analyticsWindow.gtag("event", gaEventName, {
          ...gaParams,
          menu_slug: slug,
        });
      }

      analyticsWindow.dataLayer?.push({
        event: `menu_${gaEventName}`,
        event_name: eventName,
        menu_slug: slug,
        company_name: companyName,
        ...gaParams,
      });

      if (analytics.capiEnabled) {
        void fetch(`/api/cardapio/${encodeURIComponent(slug)}/events`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: true,
          body: JSON.stringify({
            eventName,
            eventId,
            customData: metaData,
            userData: {
              fbp: readCookie("_fbp"),
              fbc: readCookie("_fbc"),
            },
          }),
        }).catch(() => undefined);
      }
    },
    [allowed, analytics, companyName, slug],
  );

  useEffect(() => {
    if (!allowed || initializedRef.current || typeof window === "undefined") return;
    initializedRef.current = true;

    const analyticsWindow = window as AnalyticsWindow;
    const {
      metaPixel,
      gtmId,
      ga4MeasurementId,
      googleAdsId,
      clarityProjectId,
    } = analytics;

    if (metaPixel.enabled && metaPixel.pixelId) {
      initMetaPixel(analyticsWindow, metaPixel.pixelId);
    }
    if (gtmId) initGtm(analyticsWindow, gtmId);
    if (ga4MeasurementId || googleAdsId) {
      initGtag(analyticsWindow, ga4MeasurementId, googleAdsId);
    }
    if (clarityProjectId) initClarity(analyticsWindow, clarityProjectId);

    const pageViewId = generateEventId("pageview");
    dispatch(
      "PageView",
      { company: companyName, menu_slug: slug },
      "page_view",
      { company_name: companyName },
      pageViewId,
      Boolean(ga4MeasurementId),
    );

    const engagementTimer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (!ga4MeasurementId && !gtmId) return;
      if (ga4MeasurementId && analyticsWindow.gtag) {
        analyticsWindow.gtag("event", "user_engagement", {
          engagement_time_msec: 15000,
          menu_slug: slug,
        });
      }
      analyticsWindow.dataLayer?.push({
        event: "menu_user_engagement",
        engagement_time_msec: 15000,
        menu_slug: slug,
      });
    }, 15000);

    return () => window.clearInterval(engagementTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed]);

  const acceptConsent = useCallback(() => {
    try {
      window.localStorage.setItem(storageKey, "accepted");
    } catch {
      // armazenamento indisponível
    }
    setConsent("accepted");
  }, [storageKey]);

  const rejectConsent = useCallback(() => {
    try {
      window.localStorage.setItem(storageKey, "rejected");
    } catch {
      // armazenamento indisponível
    }
    setConsent("rejected");
  }, [storageKey]);

  return useMemo<MenuAnalyticsApi>(
    () => ({
      consent,
      consentReady,
      consentRequired,
      acceptConsent,
      rejectConsent,
      trackViewContent(product) {
        if (viewedProductsRef.current.has(product.id)) return;
        viewedProductsRef.current.add(product.id);
        const eventId = generateEventId("viewcontent");
        dispatch(
          "ViewContent",
          {
            content_ids: [product.id],
            content_name: product.name,
            content_category: product.categoryName,
            content_type: "product",
            value: product.price,
            currency: "BRL",
            company: companyName,
            menu_slug: slug,
          },
          "view_item",
          {
            currency: "BRL",
            value: product.price,
            company_name: companyName,
            items: [
              {
                item_id: product.id,
                item_name: product.name,
                item_category: product.categoryName,
                price: product.price,
                quantity: 1,
              },
            ],
          },
          eventId,
        );
      },
      trackSearch(term) {
        const trimmed = term.trim();
        if (!trimmed) return;
        dispatch(
          "Search",
          { search_string: trimmed, company: companyName, menu_slug: slug },
          "search",
          { search_term: trimmed, company_name: companyName },
          generateEventId("search"),
        );
      },
      trackContact(source = "whatsapp") {
        dispatch(
          "Contact",
          { content_name: source, company: companyName, menu_slug: slug },
          "contact",
          { method: source, company_name: companyName },
          generateEventId("contact"),
        );
      },
      trackGenerateLead(source = "whatsapp") {
        dispatch(
          "GenerateLead",
          { content_name: source, company: companyName, menu_slug: slug },
          "generate_lead",
          { lead_source: source, company_name: companyName },
          generateEventId("lead"),
        );
      },
      trackGoogleAdsConversion(sendTo, params) {
        if (!allowed || !analytics.googleAdsId || typeof window === "undefined") return;
        const analyticsWindow = window as AnalyticsWindow;
        analyticsWindow.gtag?.("event", "conversion", {
          send_to: sendTo || analytics.googleAdsId,
          ...params,
        });
      },
    }),
    [
      acceptConsent,
      allowed,
      analytics.googleAdsId,
      companyName,
      consent,
      consentReady,
      consentRequired,
      dispatch,
      rejectConsent,
      slug,
    ],
  );
}
