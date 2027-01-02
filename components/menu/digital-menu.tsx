"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Clock,
  Globe,
  MapPin,
  MessageCircle,
  Music2,
  Search,
  X,
} from "lucide-react";
import { ConsentBanner } from "@/components/menu/consent-banner";
import { MenuProductCard } from "@/components/menu/menu-product-card";
import { ProductViewDialog } from "@/components/menu/product-view-dialog";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useMenuAnalytics } from "@/hooks/use-menu-analytics";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { TrackingAttributionDTO } from "@/types/marketing-intelligent";
import type { PublicMenuDTO, PublicMenuProductDTO } from "@/types/menu";

interface DigitalMenuProps {
  menu: PublicMenuDTO;
  attribution?: TrackingAttributionDTO | null;
}

const HIGHLIGHT_FILTERS = [
  { id: "all", label: "Todos" },
  { id: "isFeatured", label: "Destaques" },
  { id: "isPromo", label: "PromoÃ§Ãµes" },
  { id: "isBestSeller", label: "Mais vendidos" },
  { id: "isNew", label: "Novidades" },
] as const;

type HighlightFilter = (typeof HIGHLIGHT_FILTERS)[number]["id"];

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function DigitalMenu({ menu, attribution = null }: DigitalMenuProps) {
  const {
    consent,
    consentReady,
    consentRequired,
    acceptConsent,
    rejectConsent,
    trackViewContent,
    trackSearch,
    trackContact,
    trackGenerateLead,
  } = useMenuAnalytics(menu.analytics, menu.slug, menu.companyName);

  const [search, setSearch] = useState("");
  const [highlightFilter, setHighlightFilter] = useState<HighlightFilter>("all");
  const [selectedProduct, setSelectedProduct] = useState<PublicMenuProductDTO | null>(null);
  const debouncedSearch = useDebouncedValue(search, 650);
  const lastTrackedSearch = useRef("");
  const sessionIdRef = useRef("");
  const journeyViewedRef = useRef<Set<string>>(new Set());
  const trackingAllowed = !consentRequired || consent === "accepted";

  useEffect(() => {
    try {
      const key = `pedeja_campaign_session_${menu.slug}`;
      let sessionId = window.sessionStorage.getItem(key);
      if (!sessionId) {
        sessionId =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : Math.random().toString(36).slice(2);
        window.sessionStorage.setItem(key, sessionId);
      }
      sessionIdRef.current = sessionId;
    } catch {
      sessionIdRef.current = "";
    }
  }, [menu.slug]);

  const sendJourney = useCallback(
    (event: string, payload: Record<string, unknown> = {}) => {
      if (!attribution || !trackingAllowed) return;
      try {
        void fetch(`/api/cardapio/${encodeURIComponent(menu.slug)}/track`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: true,
          body: JSON.stringify({
            event,
            campaignCode: attribution.campaignCode,
            cid: attribution.cid ?? undefined,
            sessionId: sessionIdRef.current || undefined,
            ...payload,
          }),
        }).catch(() => undefined);
      } catch {
        // rastreamento nÃ£o bloqueia a experiÃªncia do cardÃ¡pio
      }
    },
    [attribution, menu.slug, trackingAllowed],
  );

  const recordProductJourney = useCallback(
    (product: PublicMenuProductDTO) => {
      if (journeyViewedRef.current.has(product.id)) return;
      journeyViewedRef.current.add(product.id);
      sendJourney("product_view", {
        productId: product.id,
        productName: product.name,
        category: product.categoryName,
        value: product.price,
      });
    },
    [sendJourney],
  );

  const handleTrackView = useCallback(
    (product: PublicMenuProductDTO) => {
      trackViewContent(product);
      recordProductJourney(product);
    },
    [recordProductJourney, trackViewContent],
  );

  useEffect(() => {
    if (!attribution || !trackingAllowed || typeof window === "undefined") return;
    let visibleMs = 0;
    let lastVisibleAt: number | null =
      document.visibilityState === "visible" ? Date.now() : null;

    const accumulate = () => {
      const now = Date.now();
      if (lastVisibleAt !== null) {
        visibleMs += now - lastVisibleAt;
        lastVisibleAt = now;
      }
    };
    const flush = () => {
      if (visibleMs >= 1000) {
        sendJourney("menu_engagement", {
          durationSeconds: Math.round(visibleMs / 1000),
        });
        visibleMs = 0;
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        lastVisibleAt = Date.now();
      } else {
        accumulate();
        lastVisibleAt = null;
        flush();
      }
    };
    const handlePageHide = () => {
      accumulate();
      lastVisibleAt = null;
      flush();
    };
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        accumulate();
        flush();
      }
    }, 30000);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      accumulate();
      flush();
    };
  }, [attribution, sendJourney, trackingAllowed]);

  const whatsappUrl = buildWhatsAppUrl(
    menu.whatsapp,
    `OlÃ¡! Vim pelo cardÃ¡pio digital da ${menu.companyName} e gostaria de fazer um pedido.`,
  );

  useEffect(() => {
    const term = debouncedSearch.trim();
    if (term.length < 2) {
      lastTrackedSearch.current = "";
      return;
    }
    if (term === lastTrackedSearch.current) return;
    lastTrackedSearch.current = term;
    trackSearch(term);
  }, [debouncedSearch, trackSearch]);

  const allProducts = useMemo(
    () => menu.categories.flatMap((category) => category.products),
    [menu.categories],
  );

  const normalizedQuery = normalize(search);
  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return allProducts.filter((product) =>
      normalize(product.name).includes(normalizedQuery),
    );
  }, [allProducts, normalizedQuery]);

  const filteredHighlights = useMemo(() => {
    if (highlightFilter === "all") return menu.highlights;
    return menu.highlights.filter((product) => product[highlightFilter]);
  }, [highlightFilter, menu.highlights]);

  function handleOpenProduct(product: PublicMenuProductDTO) {
    setSelectedProduct(product);
    trackViewContent(product);
    recordProductJourney(product);
  }

  function handleWhatsAppClick(source: string) {
    trackContact("whatsapp");
    trackGenerateLead(source);
    sendJourney("whatsapp_click", { source });
  }

  function scrollToCategory(categoryId: string) {
    const element = document.getElementById(`categoria-${categoryId}`);
    element?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const socialLinks = [
    menu.socialLinks.instagram
      ? { href: menu.socialLinks.instagram, label: "Instagram", Icon: Globe }
      : null,
    menu.socialLinks.facebook
      ? { href: menu.socialLinks.facebook, label: "Facebook", Icon: Globe }
      : null,
    menu.socialLinks.tiktok
      ? { href: menu.socialLinks.tiktok, label: "TikTok", Icon: Music2 }
      : null,
  ].filter((item): item is { href: string; label: string; Icon: typeof Globe } => Boolean(item));

  const hasInfo =
    Boolean(menu.address) ||
    Boolean(menu.openingHours) ||
    Boolean(whatsappUrl) ||
    socialLinks.length > 0;

  return (
    <div
      className="min-h-dvh bg-[#f7f4ef] text-zinc-900 antialiased"
      style={
        {
          "--menu-primary": menu.primaryColor,
          "--menu-secondary": menu.secondaryColor,
        } as CSSProperties
      }
    >
      <header className="relative overflow-hidden">
        {menu.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={menu.bannerUrl}
            alt={`Banner de ${menu.companyName}`}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(135deg, ${menu.primaryColor}, ${menu.secondaryColor})`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/25" />

        <div className="relative mx-auto flex max-w-5xl flex-col items-center px-4 pb-12 pt-10 text-center text-white sm:pb-14 sm:pt-14">
          {menu.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={menu.logoUrl}
              alt={`Logo de ${menu.companyName}`}
              className="h-24 w-24 rounded-3xl border-4 border-white/85 bg-white object-contain p-1 shadow-2xl sm:h-28 sm:w-28"
            />
          ) : (
            <div
              className="flex h-24 w-24 items-center justify-center rounded-3xl border-4 border-white/30 text-2xl font-black shadow-2xl sm:h-28 sm:w-28 sm:text-3xl"
              style={{
                backgroundImage: `linear-gradient(135deg, ${menu.primaryColor}, ${menu.secondaryColor})`,
              }}
            >
              {initials(menu.companyName)}
            </div>
          )}

          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85 backdrop-blur">
            CardÃ¡pio Digital
          </span>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight text-balance sm:text-4xl">
            {menu.companyName}
          </h1>
          {menu.description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/85 text-balance sm:text-base">
              {menu.description}
            </p>
          )}

          {socialLinks.length > 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
                >
                  <social.Icon className="h-3.5 w-3.5" />
                  {social.label}
                </a>
              ))}
            </div>
          )}
        </div>
      </header>

      {hasInfo && (
        <div className="relative z-10 mx-auto -mt-7 max-w-5xl px-4">
          <div className="rounded-3xl border border-zinc-200/80 bg-white p-4 shadow-xl sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {menu.address && (
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                      EndereÃ§o
                    </p>
                    <p className="mt-0.5 text-sm font-medium leading-snug text-zinc-800">
                      {menu.address}
                    </p>
                  </div>
                </div>
              )}
              {menu.openingHours && (
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600">
                    <Clock className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                      HorÃ¡rio de funcionamento
                    </p>
                    <p className="mt-0.5 whitespace-pre-line text-sm font-medium leading-snug text-zinc-800">
                      {menu.openingHours}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {(whatsappUrl || socialLinks.length > 0) && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleWhatsAppClick("whatsapp_header")}
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm shadow-emerald-600/20 transition-all hover:bg-emerald-700 active:scale-[0.98]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Chamar no WhatsApp
                  </a>
                )}
                {socialLinks.map((social) => (
                  <a
                    key={social.label}
                    href={social.href ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 px-3.5 text-xs font-semibold text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900"
                  >
                    <social.Icon className="h-4 w-4" />
                    {social.label}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="sticky top-0 z-30 mt-5 border-b border-zinc-200/80 bg-[#f7f4ef]/95 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar produto pelo nome..."
              aria-label="Buscar produto pelo nome"
              className="h-12 w-full rounded-2xl border border-zinc-200 bg-white pl-10 pr-10 text-sm font-medium text-zinc-900 shadow-sm outline-none transition-colors placeholder:text-zinc-400 focus:border-[var(--menu-primary)] focus:ring-2 focus:ring-[var(--menu-primary)]/15"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpar busca"
                className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {!normalizedQuery && menu.categories.length > 0 && (
            <div className="mt-2.5 flex gap-2 overflow-x-auto pb-0.5 scrollbar-none">
              {menu.categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => scrollToCategory(category.id)}
                  className="shrink-0 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-600 shadow-sm transition-colors hover:border-[var(--menu-primary)]/40 hover:text-[var(--menu-primary)]"
                >
                  {category.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-6 sm:pt-8">
        {normalizedQuery ? (
          <section aria-live="polite">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                  Resultados da busca
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  {searchResults.length}{" "}
                  {searchResults.length === 1
                    ? "produto encontrado"
                    : "produtos encontrados"}{" "}
                  para &ldquo;{search.trim()}&rdquo;
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSearch("")}
                className="text-xs font-bold text-[var(--menu-primary)] hover:underline"
              >
                Limpar busca
              </button>
            </div>

            {searchResults.length === 0 ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-white/60 px-6 py-14 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
                  <Search className="h-6 w-6" />
                </span>
                <p className="mt-3 font-bold">Nenhum produto encontrado</p>
                <p className="mt-1 max-w-xs text-sm text-zinc-500">
                  Tente buscar por outro nome ou veja as categorias do cardÃ¡pio.
                </p>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                {searchResults.map((product) => (
                  <MenuProductCard
                    key={product.id}
                    product={product}
                    onOpen={handleOpenProduct}
                    onVisible={handleTrackView}
                  />
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            {menu.highlights.length > 0 && (
              <section className="mb-8">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                      Destaques da casa
                    </h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      Os favoritos, novidades e promoÃ§Ãµes para vocÃª escolher mais rÃ¡pido.
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {HIGHLIGHT_FILTERS.map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setHighlightFilter(filter.id)}
                      className={cn(
                        "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors",
                        highlightFilter === filter.id
                          ? "border-transparent bg-[var(--menu-primary)] text-white shadow-sm"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-[var(--menu-primary)]/40 hover:text-[var(--menu-primary)]",
                      )}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>

                {filteredHighlights.length === 0 ? (
                  <p className="mt-4 rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-4 py-6 text-center text-sm text-zinc-500">
                    Nenhum produto nesta categoria de destaque no momento.
                  </p>
                ) : (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                    {filteredHighlights.map((product) => (
                      <MenuProductCard
                        key={`highlight-${product.id}`}
                        product={product}
                        onOpen={handleOpenProduct}
                        onVisible={handleTrackView}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}

            {allProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-zinc-300 bg-white/60 px-6 py-16 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-zinc-100 text-zinc-400">
                  <Clock className="h-7 w-7" />
                </span>
                <h2 className="mt-4 text-xl font-extrabold">CardÃ¡pio em preparaÃ§Ã£o</h2>
                <p className="mt-1.5 max-w-sm text-sm text-zinc-500">
                  A empresa ainda estÃ¡ montando o cardÃ¡pio digital. Volte em breve
                  ou fale com a equipe pelo WhatsApp.
                </p>
              </div>
            ) : (
              <div className="space-y-9">
                {menu.categories.map((category) => (
                  <section
                    key={category.id}
                    id={`categoria-${category.id}`}
                    className="scroll-mt-32 sm:scroll-mt-36"
                  >
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                        {category.name}
                      </h2>
                      <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-500 shadow-sm ring-1 ring-zinc-200">
                        {category.products.length}{" "}
                        {category.products.length === 1 ? "item" : "itens"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                      {category.products.map((product) => (
                        <MenuProductCard
                          key={product.id}
                          product={product}
                          onOpen={handleOpenProduct}
                          onVisible={handleTrackView}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-zinc-200 bg-white/70">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-2 px-4 py-8 text-center">
          <p className="text-sm font-bold text-zinc-800">{menu.companyName}</p>
          {menu.address && <p className="text-xs text-zinc-500">{menu.address}</p>}
          {menu.openingHours && (
            <p className="whitespace-pre-line text-xs text-zinc-500">
              {menu.openingHours}
            </p>
          )}
          <p className="mt-2 text-[11px] text-zinc-400">
            CardÃ¡pio Digital Â· {menu.companyName}
          </p>
        </div>
      </footer>

      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => handleWhatsAppClick("whatsapp_floating")}
          aria-label="Pedir pelo WhatsApp"
          className="fixed bottom-5 right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-emerald-600 px-4 text-sm font-bold text-white shadow-2xl shadow-emerald-700/30 transition-all hover:bg-emerald-700 active:scale-95 sm:right-6"
        >
          <MessageCircle className="h-5 w-5" />
          <span className="hidden sm:inline">Pedir no WhatsApp</span>
        </a>
      )}

      <ProductViewDialog
        product={selectedProduct}
        companyName={menu.companyName}
        whatsapp={menu.whatsapp}
        onClose={() => setSelectedProduct(null)}
        onWhatsAppClick={() => handleWhatsAppClick("whatsapp_product")}
      />

      {consentRequired && consentReady && consent === "pending" && (
        <ConsentBanner onAccept={acceptConsent} onReject={rejectConsent} />
      )}
    </div>
  );
}
