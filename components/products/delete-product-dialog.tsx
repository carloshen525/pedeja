"use client";

import { useEffect, useState } from "react";
import { CircleAlert, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/products/product-image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/format";
import { ApiClientError } from "@/services/api-client";
import { productsService } from "@/services/products.service";
import type { ProductDTO } from "@/types/product";

interface DeleteProductDialogProps {
  product: ProductDTO | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (product: ProductDTO) => void;
}

export function DeleteProductDialog({
  product,
  onOpenChange,
  onDeleted,
}: DeleteProductDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = product !== null;
  const productId = product?.id ?? null;

  useEffect(() => {
    if (productId) {
      setSubmitting(false);
      setError(null);
    }
  }, [productId]);

  async function handleDelete() {
    if (!product || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      await productsService.delete(product.id);
      toast.success(`Produto "${product.name}" excluído.`);
      onDeleted(product);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível excluir o produto. Tente novamente.",
      );
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <Trash2 className="h-5 w-5" />
          </div>
          <DialogTitle>Excluir produto</DialogTitle>
          <DialogDescription>
            Esta ação remove o produto do catálogo e apaga a imagem do
            armazenamento. Não é possível desfazer.
          </DialogDescription>
        </DialogHeader>

        {product && (
          <>
            <div className="flex items-center gap-3 rounded-2xl border bg-muted/30 p-3">
              <ProductImage
                imageUrl={product.imageUrl}
                thumbnailUrl={product.thumbnailUrl}
                alt={product.name}
                sizes="56px"
                className="h-14 w-14 shrink-0 rounded-xl border"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{product.name}</p>
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {product.code} · {product.category.name}
                </p>
                <p className="mt-0.5 text-sm font-bold text-primary">
                  {formatCurrency(product.price)}
                </p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm font-medium text-destructive animate-fade-in"
              >
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <DialogFooter className="pt-1">
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={submitting}>
                  Cancelar
                </Button>
              </DialogClose>
              <Button
                type="button"
                variant="destructive"
                disabled={submitting}
                onClick={() => void handleDelete()}
              >
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Excluindo...
                  </>
                ) : (
                  <>
                    <Trash2 />
                    Excluir produto
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
