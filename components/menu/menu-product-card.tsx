"use client";

import { useEffect, useRef } from "react";
import {
  Ban,
  Plus,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
} from "lucide-react";
import { ProductImage } from "@/components/products/product-image";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PublicMenuProductDTO } from "@/types/menu";

interface MenuProductCardProps {
  product: PublicMenuProductDTO;
  onOpen: (product: PublicMenuProductDTO) => void;
  onVisible: (product: PublicMenuProductDTO) => void;
}

const BADGES = [
  { key: "isFeatured", label: "Destaque", className: "bg-amber-500 text-white", Icon: Star },
  { key: "isPromo", label: "Promoção", className: "bg-rose-500 text-white", Icon: Tag },
  {
    key: "isBestSeller",
    label: "Mais vendido",
    className: "bg-emerald-600 text-white",
    Icon: TrendingUp,
  },
  { key: "isNew", label: "Novidade", className: "bg-sky-500 text-white", Icon: Sparkles },
] as const;

export function MenuProductCard({ product, onOpen, onVisible }: MenuProductCardProps) {
  const cardRef = useRef<HTMLButtonElement>(null);
  const visibleCallbackRef = useRef(onVisible);
  visibleCallbackRef.current = onVisible;

  useEffect(() => {
    const element = cardRef.current;
    if (!element) return;

    if (typeof IntersectionObserver === "undefined") {
      visibleCallbackRef.current(product);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          visibleCallbackRef.current(product);
          observer.disconnect();
        }
      },
      { threshold: 0.55 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [product]);

  const unavailable = !product.active;

  return (
    <button
      ref={cardRef}
      type="button"
      disabled={unavailable}
      onClick={() => {
        if (!unavailable) onOpen(product);
      }}
      aria-label={
        unavailable
          ? `${product.name} — indisponível`
          : `Ver ${product.name} — ${formatCurrency(product.price)}`
      }
      className={cn(
        "group flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200/80 bg-white text-left shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--menu-primary)]",
        unavailable
          ? "cursor-not-allowed opacity-90"
          : "hover:-translate-y-0.5 hover:border-[var(--menu-primary)]/40 hover:shadow-lg active:scale-[0.98]",
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100">
        <ProductImage
          imageUrl={product.imageUrl}
          thumbnailUrl={product.thumbnailUrl}
          alt={product.name}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
          className="absolute inset-0 h-full w-full"
          imageClassName={cn(
            "transition-transform duration-300",
            !unavailable && "group-hover:scale-105",
            unavailable && "grayscale",
          )}
        />

        {!unavailable && (
          <div className="absolute left-2 top-2 flex max-w-[92%] flex-wrap gap-1">
            {BADGES.filter((badge) => product[badge.key]).map((badge) => (
              <span
                key={badge.key}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm",
                  badge.className,
                )}
              >
                <badge.Icon className="h-3 w-3" />
                {badge.label}
              </span>
            ))}
          </div>
        )}

        {unavailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-zinc-900/45">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-900/90 px-3 py-1.5 text-xs font-bold text-white shadow">
              <Ban className="h-3.5 w-3.5" />
              Indisponível
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">
          {product.categoryName}
        </p>
        <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-zinc-900 sm:text-base">
          {product.name}
        </h3>
        {product.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-500">
            {product.description}
          </p>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <span
            className={cn(
              "text-base font-extrabold tracking-tight sm:text-lg",
              unavailable ? "text-zinc-400" : "text-[var(--menu-primary)]",
            )}
          >
            {formatCurrency(product.price)}
          </span>
          {!unavailable && (
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--menu-primary)]/10 text-[var(--menu-primary)] transition-colors duration-200 group-hover:bg-[var(--menu-primary)] group-hover:text-white">
              <Plus className="h-4 w-4" />
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
