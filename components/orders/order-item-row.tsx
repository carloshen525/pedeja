"use client";

import {
  Loader2,
  Minus,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
} from "lucide-react";
import { ProductImage } from "@/components/products/product-image";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OrderItemDTO } from "@/types/order";

interface OrderItemRowProps {
  item: OrderItemDTO;
  pending: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
  onRemove: () => void;
  onEditNote: () => void;
}

export function OrderItemRow({
  item,
  pending,
  onDecrease,
  onIncrease,
  onRemove,
  onEditNote,
}: OrderItemRowProps) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-background p-3 transition-all duration-200 animate-fade-in",
        pending && "opacity-70",
      )}
    >
      <div className="flex items-start gap-2.5">
        <ProductImage
          imageUrl={item.imageUrl}
          thumbnailUrl={item.thumbnailUrl}
          alt={item.productName}
          sizes="56px"
          className="h-14 w-14 shrink-0 rounded-xl border"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold leading-snug">
              {item.productName}
            </p>
            <p className="shrink-0 text-sm font-bold tabular-nums">
              {formatCurrency(item.total)}
            </p>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatCurrency(item.unitPrice)} por unidade
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div className="flex shrink-0 items-center rounded-lg border bg-muted/40 p-0.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="h-7 w-7 rounded-md"
                disabled={pending || item.quantity <= 1}
                onClick={onDecrease}
                aria-label={`Diminuir quantidade de ${item.productName}`}
              >
                <Minus className="h-3.5 w-3.5" />
              </Button>
              <span
                className="w-7 text-center text-sm font-bold tabular-nums"
                aria-live="polite"
              >
                {item.quantity}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="h-7 w-7 rounded-md"
                disabled={pending || item.quantity >= 999}
                onClick={onIncrease}
                aria-label={`Aumentar quantidade de ${item.productName}`}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>

            {!item.notes && (
              <button
                type="button"
                onClick={onEditNote}
                disabled={pending}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                <StickyNote className="h-3.5 w-3.5 shrink-0" />
                Observação
              </button>
            )}
          </div>

          {item.notes && (
            <button
              type="button"
              onClick={onEditNote}
              disabled={pending}
              className="group/note mt-2 flex w-full items-start gap-1.5 rounded-lg bg-amber-500/10 px-2 py-1.5 text-left text-xs font-medium text-amber-800 transition-colors hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 dark:text-amber-300"
            >
              <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="line-clamp-2 flex-1">{item.notes}</span>
              <Pencil className="mt-0.5 h-3 w-3 shrink-0 opacity-50 transition-opacity group-hover/note:opacity-100" />
            </button>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={pending}
          onClick={onRemove}
          aria-label={`Remover ${item.productName}`}
          title="Remover item"
          className="-mr-1 -mt-1 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 />
        </Button>
      </div>

      {pending && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" />
          Atualizando item...
        </div>
      )}
    </div>
  );
}
