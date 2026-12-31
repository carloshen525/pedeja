"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CircleAlert, Loader2, Package, Save } from "lucide-react";
import { toast } from "sonner";
import { ProductImageField } from "@/components/products/product-image-field";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/services/api-client";
import { productsService } from "@/services/products.service";
import type { CategoryDTO, ProductDTO } from "@/types/product";

interface ProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ProductDTO | null;
  categories: CategoryDTO[];
  onSaved: (product: ProductDTO) => void;
}

export function ProductDialog({
  open,
  onOpenChange,
  product,
  categories,
  onSaved,
}: ProductDialogProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [active, setActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPromo, setIsPromo] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const defaultCategoryId = categories[0]?.id ?? "";

  useEffect(() => {
    if (!open) return;

    setError(null);
    setSubmitting(false);
    setImageFile(null);
    setRemoveExistingImage(false);

    if (product) {
      setName(product.name);
      setCode(product.code);
      setDescription(product.description ?? "");
      setPrice(product.price.toFixed(2));
      setCategoryId(product.categoryId);
      setActive(product.active);
      setIsFeatured(product.isFeatured);
      setIsPromo(product.isPromo);
      setIsBestSeller(product.isBestSeller);
      setIsNew(product.isNew);
    } else {
      setName("");
      setCode("");
      setDescription("");
      setPrice("");
      setCategoryId(defaultCategoryId);
      setActive(true);
      setIsFeatured(false);
      setIsPromo(false);
      setIsBestSeller(false);
      setIsNew(false);
    }
  }, [open, product, defaultCategoryId]);

  function handleImageFileChange(file: File | null) {
    setImageFile(file);
    if (file) setRemoveExistingImage(false);
    setError(null);
  }

  function handleRemoveImage() {
    setImageFile(null);
    setRemoveExistingImage(Boolean(product?.imageUrl));
    setError(null);
  }

  function handleRestoreExistingImage() {
    setImageFile(null);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedName = name.trim();
    const trimmedCode = code.trim().toUpperCase();
    const parsedPrice = Number(price.replace(",", "."));

    if (trimmedName.length < 2) {
      setError("Informe o nome do produto com pelo menos 2 caracteres.");
      return;
    }
    if (!trimmedCode) {
      setError("Informe o código do produto.");
      return;
    }
    if (!categoryId) {
      setError("Selecione uma categoria. Cadastre uma categoria se necessário.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError("Informe um preço válido maior que zero.");
      return;
    }
    if (parsedPrice > 999999.99) {
      setError("O preço informado é muito alto.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        name: trimmedName,
        code: trimmedCode,
        description: description.trim() || null,
        price: Math.round(parsedPrice * 100) / 100,
        categoryId,
        active,
        isFeatured,
        isPromo,
        isBestSeller,
        isNew,
      };
      const saved = product
        ? await productsService.update(
            product.id,
            {
              ...payload,
              removeImage: !imageFile && removeExistingImage,
            },
            { imageFile },
          )
        : await productsService.create(payload, { imageFile });
      toast.success(
        product
          ? "Produto atualizado com sucesso."
          : "Produto cadastrado com sucesso.",
      );
      onSaved(saved);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar o produto. Tente novamente.",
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
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Package className="h-5 w-5" />
          </div>
          <DialogTitle>
            {product ? "Editar produto" : "Novo produto"}
          </DialogTitle>
          <DialogDescription>
            {product
              ? "Atualize os dados e a imagem do produto. Alterações de nome e preço não afetam comandas já lançadas."
              : "Cadastre um novo item com foto para aparecer no catálogo das comandas."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm font-medium text-destructive animate-fade-in"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-[240px_minmax(0,1fr)] md:items-start md:gap-5">
            <div className="min-w-0">
              <ProductImageField
                file={imageFile}
                existingImageUrl={product?.imageUrl ?? null}
                removeExisting={removeExistingImage}
                onFileChange={handleImageFileChange}
                onRestoreExisting={handleRestoreExistingImage}
                onRemoveImage={handleRemoveImage}
                disabled={submitting}
              />
            </div>

            <div className="min-w-0 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="product-name">Nome</Label>
            <Input
              id="product-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex: X-Burger, Pão de Queijo..."
              maxLength={80}
              autoFocus
              autoComplete="off"
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="product-description">Descrição</Label>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {description.length}/300
              </span>
            </div>
            <Textarea
              id="product-description"
              value={description}
              onChange={(event) => setDescription(event.target.value.slice(0, 300))}
              placeholder="Descreva os ingredientes e diferenciais para o cardápio digital..."
              maxLength={300}
              rows={3}
              disabled={submitting}
              className="resize-none"
            />
            <p className="text-[11px] text-muted-foreground">
              Aparece no cardápio digital do cliente.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="product-code">Código</Label>
              <Input
                id="product-code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                placeholder="Ex: L001"
                maxLength={30}
                autoComplete="off"
                disabled={submitting}
                className="font-mono uppercase"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="product-price">Preço</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                  R$
                </span>
                <Input
                  id="product-price"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  max="999999.99"
                  value={price}
                  onChange={(event) => setPrice(event.target.value)}
                  placeholder="0,00"
                  disabled={submitting}
                  className="pl-10 tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-category">Categoria</Label>
            <Select
              value={categoryId}
              onValueChange={setCategoryId}
              disabled={submitting || categories.length === 0}
            >
              <SelectTrigger id="product-category">
                <SelectValue placeholder="Selecione uma categoria" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {categories.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Nenhuma categoria cadastrada. Feche esta janela e cadastre uma
                categoria primeiro.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-3.5 py-3">
            <div>
              <Label htmlFor="product-active" className="cursor-pointer">
                Produto ativo
              </Label>
              <p className="mt-1 text-xs text-muted-foreground">
                Produtos inativos não aparecem no catálogo das comandas.
              </p>
            </div>
            <Switch
              id="product-active"
              checked={active}
              onCheckedChange={setActive}
              disabled={submitting}
            />
          </div>

          <div className="rounded-xl border bg-muted/30 p-3.5">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Destaques no cardápio digital
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {[
                {
                  id: "product-featured",
                  label: "Destaque",
                  checked: isFeatured,
                  onChange: setIsFeatured,
                },
                {
                  id: "product-promo",
                  label: "Promoção",
                  checked: isPromo,
                  onChange: setIsPromo,
                },
                {
                  id: "product-bestseller",
                  label: "Mais vendido",
                  checked: isBestSeller,
                  onChange: setIsBestSeller,
                },
                {
                  id: "product-new",
                  label: "Novidade",
                  checked: isNew,
                  onChange: setIsNew,
                },
              ].map((flag) => (
                <label
                  key={flag.id}
                  htmlFor={flag.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background px-2.5 py-2 text-xs font-semibold"
                >
                  {flag.label}
                  <Switch
                    id={flag.id}
                    checked={flag.checked}
                    onCheckedChange={flag.onChange}
                    disabled={submitting}
                  />
                </label>
              ))}
            </div>
          </div>
            </div>
          </div>

          <DialogFooter className="pt-1">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={submitting}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={submitting || categories.length === 0}>
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save />
                  {product ? "Salvar alterações" : "Cadastrar produto"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
