"use client";

import { useEffect } from "react";
import {
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  X,
} from "lucide-react";
import { ProductImage } from "@/components/products/product-image";
import { formatCurrency } from "@/lib/format";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { PublicMenuProductDTO } from "@/types/menu";

interface ProductViewDialogProps {
  product: PublicMenuProductDTO | null;
  companyName: string;
  whatsapp: string | null;
  onClose: () => void;
  onWhatsAppClick: (product: PublicMenuProductDTO) => void;
}

const FLAG_LABELS = [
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

export function ProductViewDialog({
  product,
  companyName,
  whatsapp,
  onClose,
  onWhatsAppClick,
}: ProductViewDialogProps) {
  useEffect(() => {
    if (!product) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [product, onClose]);

  if (!product) return null;

  const unavailable = !product.active;
  const whatsappUrl = buildWhatsAppUrl(
    whatsapp,
    `Olá! Vi o produto "${product.name}" (${formatCurrency(product.price)}) no cardápio digital da ${companyName} e gostaria de fazer um pedido.`,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white text-zinc-900 shadow-2xl animate-fade-up sm:rounded-3xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes do produto"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-zinc-700 shadow-md transition-colors hover:bg-white hover:text-zinc-950"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100">
          <ProductImage
            imageUrl={product.imageUrl}
            thumbnailUrl={product.thumbnailUrl}
            alt={product.name}
            sizes="(max-width: 640px) 100vw, 448px"
            className="absolute inset-0 h-full w-full"
            imageClassName={cn(unavailable && "grayscale")}
          />
          {!unavailable && (
            <div className="absolute left-3 top-3 flex max-w-[85%] flex-wrap gap-1.5">
              {FLAG_LABELS.filter((badge) => product[badge.key]).map((badge) => (
                <span
                  key={badge.key}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm",
                    badge.className,
                  )}
                >
                  <badge.Icon className="h-3 w-3" />
                  {badge.label}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4 p-5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400">
              {product.categoryName}
            </p>
            <h2 className="mt-1 text-xl font-extrabold leading-tight tracking-tight text-zinc-900">
              {product.name}
            </h2>
            {product.description && (
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {product.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-zinc-50 px-4 py-3">
            <span className="text-sm font-medium text-zinc-500">Preço</span>
            <span
              className={cn(
                "text-2xl font-extrabold tracking-tight",
                unavailable ? "text-zinc-400" : "text-[var(--menu-primary)]",
              )}
            >
              {formatCurrency(product.price)}
            </span>
          </div>

          {unavailable ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3.5 text-sm font-semibold text-zinc-500">
              Produto indisponível no momento
            </div>
          ) : whatsappUrl ? (
            <div className="space-y-2">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onWhatsAppClick(product)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-600/25 transition-all hover:bg-emerald-700 active:scale-[0.98]"
              >
                <MessageCircle className="h-5 w-5" />
                Pedir pelo WhatsApp
              </a>
              <p className="text-center text-[11px] leading-relaxed text-zinc-400">
                Você será direcionado ao WhatsApp da empresa para finalizar o pedido.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                disabled
                className="flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl bg-zinc-100 px-4 py-3.5 text-sm font-semibold text-zinc-500"
              >
                <ShoppingBag className="h-4 w-4" />
                Pedidos online em breve
              </button>
              <p className="text-center text-[11px] text-zinc-400">
                Fale com a empresa para fazer seu pedido.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
