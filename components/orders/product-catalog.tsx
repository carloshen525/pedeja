"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Package,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { ProductImage } from "@/components/products/product-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductDTO } from "@/types/product";

interface ProductCatalogProps {
  products: ProductDTO[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectProduct: (product: ProductDTO) => void;
  disabled?: boolean;
  className?: string;
  pickerMode?: boolean;
}

export function ProductCatalog({
  products,
  loading,
  error,
  onRetry,
  onSelectProduct,
  disabled = false,
  className,
  pickerMode = false,
}: ProductCatalogProps) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string>("all");
  const [addedProductId, setAddedProductId] = useState<string | null>(null);
  const addedTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimer.current) window.clearTimeout(addedTimer.current);
    };
  }, []);

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const product of products) {
      map.set(product.category.id, product.category.name);
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    return products.filter((product) => {
      if (categoryId !== "all" && product.categoryId !== categoryId) return false;
      if (!normalizedQuery) return true;

      const haystack = `${product.name} ${product.code} ${product.category.name}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return normalizedQuery
        .split(/\s+/)
        .every((term) => haystack.includes(term));
    });
  }, [products, query, categoryId]);

  function handleSelect(product: ProductDTO) {
    onSelectProduct(product);
    setAddedProductId(product.id);
    if (addedTimer.current) window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setAddedProductId(null), 550);
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      <div className={cn("shrink-0 space-y-3 border-b p-4", pickerMode && "pr-12")}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">
              {pickerMode ? "Adicionar produtos" : "Produtos"}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Toque para adicionar à comanda
            </p>
          </div>
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-muted px-2 text-[11px] font-bold text-muted-foreground">
            {filteredProducts.length}
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nome ou código..."
            aria-label="Buscar produtos"
            className="h-10 rounded-xl bg-background pl-9 pr-9 text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          <button
            type="button"
            onClick={() => setCategoryId("all")}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              categoryId === "all"
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground",
            )}
          >
            Todos
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => setCategoryId(category.id)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                categoryId === category.id
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground",
              )}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3.5 scrollbar-thin">
        {loading ? (
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="overflow-hidden rounded-2xl border bg-card"
              >
                <Skeleton className="aspect-[4/3] w-full rounded-none" />
                <div className="space-y-2 p-3">
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-4 w-2/5" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center">
            <p className="text-sm font-semibold">Não foi possível carregar os produtos</p>
            <p className="mt-1 text-xs text-muted-foreground">{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={onRetry}
            >
              <RefreshCw />
              Tentar novamente
            </Button>
          </div>
        ) : products.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Package className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold">Nenhum produto ativo</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Cadastre produtos ativos para lançar nas comandas.
            </p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Search className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-semibold">Nenhum produto encontrado</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Tente outro termo de busca ou selecione outra categoria.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setQuery("");
                setCategoryId("all");
              }}
            >
              Limpar filtros
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filteredProducts.map((product) => {
              const isAdded = addedProductId === product.id;

              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelect(product)}
                  aria-label={`Adicionar ${product.name} por ${formatCurrency(product.price)}`}
                  className={cn(
                    "group relative flex flex-col overflow-hidden rounded-2xl border bg-background text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
                    isAdded && "border-primary ring-2 ring-primary/30",
                  )}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                    <ProductImage
                      imageUrl={product.imageUrl}
                      thumbnailUrl={product.thumbnailUrl}
                      alt={product.name}
                      sizes="(max-width: 640px) 45vw, 190px"
                      className="absolute inset-0 h-full w-full"
                      imageClassName="transition-transform duration-300 group-hover:scale-[1.05]"
                    />

                    <span className="absolute right-2 top-2 rounded-md bg-background/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground shadow-sm backdrop-blur-sm">
                      {product.code}
                    </span>

                    {isAdded && (
                      <span className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow-md animate-scale-in">
                        <Check className="h-4 w-4" />
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col p-3">
                    <p className="line-clamp-2 text-sm font-semibold leading-snug">
                      {product.name}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-muted-foreground">
                      {product.category.name}
                    </p>

                    <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
                      <span className="text-sm font-bold tracking-tight text-primary sm:text-base">
                        {formatCurrency(product.price)}
                      </span>
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
                          isAdded
                            ? "bg-emerald-500 text-white"
                            : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground",
                        )}
                      >
                        {isAdded ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Plus className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
