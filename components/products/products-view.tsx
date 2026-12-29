"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { CategoryManagerDialog } from "@/components/products/category-manager-dialog";
import { DeleteProductDialog } from "@/components/products/delete-product-dialog";
import { ProductDialog } from "@/components/products/product-dialog";
import { ProductImage } from "@/components/products/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useRealtime } from "@/hooks/use-realtime";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { productsService } from "@/services/products.service";
import type { CategoryDTO, ProductDTO } from "@/types/product";

type StatusFilter = "all" | "active" | "inactive";

function sortProducts(list: ProductDTO[]): ProductDTO[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export function ProductsView() {
  const { catalogRevision } = useRealtime();

  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<ProductDTO | null>(null);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const togglingRef = useRef<Set<string>>(new Set());

  const loadSequence = useRef(0);
  const initialRevision = useRef(catalogRevision);

  const loadData = useCallback(async (showLoading = true) => {
    const sequence = ++loadSequence.current;
    if (showLoading) setLoading(true);
    setError(null);

    try {
      const [productList, categoryList] = await Promise.all([
        productsService.list(true),
        productsService.listCategories(),
      ]);
      if (sequence !== loadSequence.current) return;
      setProducts(sortProducts(productList));
      setCategories(categoryList);
    } catch (requestError) {
      if (sequence !== loadSequence.current) return;
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar o catálogo. Tente novamente.",
      );
    } finally {
      if (sequence === loadSequence.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      const list = await productsService.listCategories();
      setCategories(list);
    } catch (requestError) {
      console.error("[products] Falha ao atualizar categorias:", requestError);
    }
  }, []);

  useEffect(() => {
    void loadData(true);
  }, [loadData]);

  useEffect(() => {
    if (catalogRevision === initialRevision.current) return;
    const timer = window.setTimeout(() => void loadData(false), 150);
    return () => window.clearTimeout(timer);
  }, [catalogRevision, loadData]);

  function handleRefresh() {
    setRefreshing(true);
    void loadData(false);
  }

  const filteredProducts = useMemo(() => {
    const normalizedQuery = search
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    return products.filter((product) => {
      if (categoryFilter !== "all" && product.categoryId !== categoryFilter) {
        return false;
      }
      if (statusFilter === "active" && !product.active) return false;
      if (statusFilter === "inactive" && product.active) return false;

      if (!normalizedQuery) return true;
      const haystack = `${product.name} ${product.code} ${product.category.name}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return normalizedQuery
        .split(/\s+/)
        .every((term) => haystack.includes(term));
    });
  }, [products, search, categoryFilter, statusFilter]);

  const activeCount = useMemo(
    () => products.filter((product) => product.active).length,
    [products],
  );
  const inactiveCount = products.length - activeCount;
  const hasActiveFilters =
    search.trim().length > 0 ||
    categoryFilter !== "all" ||
    statusFilter !== "all";

  function openNewProduct() {
    setEditingProduct(null);
    setProductDialogOpen(true);
  }

  function openEditProduct(product: ProductDTO) {
    setEditingProduct(product);
    setProductDialogOpen(true);
  }

  function handleProductDeleted(product: ProductDTO) {
    setProducts((previous) =>
      previous.filter((item) => item.id !== product.id),
    );
    setDeletingProduct(null);
    void loadCategories();
  }

  function handleProductSaved(saved: ProductDTO) {
    setProducts((previous) => {
      const exists = previous.some((product) => product.id === saved.id);
      const next = exists
        ? previous.map((product) => (product.id === saved.id ? saved : product))
        : [...previous, saved];
      return sortProducts(next);
    });
    setProductDialogOpen(false);
    setEditingProduct(null);
    void loadCategories();
  }

  function markToggling(productId: string, pending: boolean) {
    if (pending) {
      togglingRef.current.add(productId);
    } else {
      togglingRef.current.delete(productId);
    }
    setTogglingIds(new Set(togglingRef.current));
  }

  async function handleToggleActive(product: ProductDTO, active: boolean) {
    if (togglingRef.current.has(product.id)) return;

    markToggling(product.id, true);
    try {
      const updated = await productsService.update(product.id, { active });
      setProducts((previous) =>
        previous.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success(
        active
          ? `"${product.name}" está ativo novamente.`
          : `"${product.name}" foi desativado.`,
      );
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível alterar o status do produto.",
      );
    } finally {
      markToggling(product.id, false);
    }
  }

  function clearFilters() {
    setSearch("");
    setCategoryFilter("all");
    setStatusFilter("all");
  }

  return (
    <PageContainer>
      <PageHeader
        title="Produtos"
        description="Cadastre e organize os produtos que aparecem no catálogo das comandas."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handleRefresh}
              disabled={loading || refreshing}
              aria-label="Atualizar catálogo"
              title="Atualizar catálogo"
              className="px-3.5"
            >
              <RefreshCw className={cn(refreshing && "animate-spin")} />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setCategoryDialogOpen(true)}
            >
              <Tags />
              Categorias
            </Button>
            <Button type="button" size="lg" onClick={openNewProduct}>
              <Plus />
              Novo produto
            </Button>
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-soft">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Package className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Produtos cadastrados
            </p>
            <p className="text-xl font-bold leading-tight">{products.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-soft">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Ativos no catálogo
            </p>
            <p className="text-xl font-bold leading-tight">{activeCount}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-soft">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-500/12 text-zinc-600 dark:text-zinc-400">
            <span className="h-2.5 w-2.5 rounded-full bg-zinc-400" />
          </span>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Inativos
            </p>
            <p className="text-xl font-bold leading-tight">{inactiveCount}</p>
          </div>
        </div>
      </div>

      <Card className="mb-5 p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nome, código ou categoria..."
              aria-label="Buscar produtos"
              className="pl-10 pr-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpar busca"
                className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:w-[380px]">
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger aria-label="Filtrar por categoria">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as StatusFilter)}
            >
              <SelectTrigger aria-label="Filtrar por status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os status</SelectItem>
                <SelectItem value="active">Somente ativos</SelectItem>
                <SelectItem value="inactive">Somente inativos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {hasActiveFilters && !loading && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
            <span>
              Exibindo {filteredProducts.length} de {products.length} produtos
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold text-primary hover:underline"
            >
              Limpar filtros
            </button>
          </div>
        )}
      </Card>

      {loading ? (
        <Card className="overflow-hidden">
          <div className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4">
                <Skeleton className="h-11 w-11 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/5" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
                <Skeleton className="h-8 w-24" />
              </div>
            ))}
          </div>
        </Card>
      ) : error ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <p className="font-semibold">Não foi possível carregar os produtos</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button
            type="button"
            variant="outline"
            className="mt-5"
            onClick={() => void loadData(true)}
          >
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
            <Package className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-tight">
            {products.length === 0
              ? "Nenhum produto cadastrado"
              : "Nenhum produto encontrado"}
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {products.length === 0
              ? "Cadastre o primeiro produto para começar a vender nas comandas."
              : "Ajuste a busca ou os filtros para encontrar o que procura."}
          </p>
          {products.length === 0 ? (
            <Button type="button" className="mt-5" onClick={openNewProduct}>
              <Plus />
              Novo produto
            </Button>
          ) : (
            <Button type="button" variant="outline" className="mt-5" onClick={clearFilters}>
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <>
          <Card className="hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Produto</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Preço</TableHead>
                  <TableHead>Ativo</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => {
                  const toggling = togglingIds.has(product.id);
                  return (
                    <TableRow key={product.id} className={cn(toggling && "opacity-70")}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ProductImage
                            imageUrl={product.imageUrl}
                            thumbnailUrl={product.thumbnailUrl}
                            alt={product.name}
                            sizes="56px"
                            className={cn(
                              "h-14 w-14 shrink-0 rounded-xl border",
                              !product.active && "opacity-70 grayscale",
                            )}
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{product.name}</p>
                            <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                              {product.code}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-medium">
                          {product.category.name}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold tabular-nums">
                        {formatCurrency(product.price)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Switch
                            checked={product.active}
                            disabled={toggling}
                            onCheckedChange={(checked) =>
                              void handleToggleActive(product, checked)
                            }
                            aria-label={`${product.active ? "Desativar" : "Ativar"} ${product.name}`}
                          />
                          <span
                            className={cn(
                              "text-xs font-semibold",
                              product.active
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground",
                            )}
                          >
                            {product.active ? "Ativo" : "Inativo"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditProduct(product)}
                            aria-label={`Editar ${product.name}`}
                            title="Editar produto"
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <Pencil />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeletingProduct(product)}
                            aria-label={`Excluir ${product.name}`}
                            title="Excluir produto"
                            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          <div className="space-y-3 md:hidden">
            {filteredProducts.map((product) => {
              const toggling = togglingIds.has(product.id);
              return (
                <Card
                  key={product.id}
                  className={cn("p-4 transition-opacity", toggling && "opacity-70")}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <ProductImage
                        imageUrl={product.imageUrl}
                        thumbnailUrl={product.thumbnailUrl}
                        alt={product.name}
                        sizes="72px"
                        className={cn(
                          "h-[72px] w-[72px] shrink-0 rounded-xl border",
                          !product.active && "opacity-70 grayscale",
                        )}
                      />
                      <div className="min-w-0">
                        <p className="font-semibold leading-snug">{product.name}</p>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          {product.code} · {product.category.name}
                        </p>
                        <p className="mt-2 text-lg font-bold text-primary">
                          {formatCurrency(product.price)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEditProduct(product)}
                        aria-label={`Editar ${product.name}`}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeletingProduct(product)}
                        aria-label={`Excluir ${product.name}`}
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t pt-3">
                    <span
                      className={cn(
                        "text-xs font-semibold",
                        product.active
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground",
                      )}
                    >
                      {product.active ? "Ativo no catálogo" : "Inativo"}
                    </span>
                    <Switch
                      checked={product.active}
                      disabled={toggling}
                      onCheckedChange={(checked) =>
                        void handleToggleActive(product, checked)
                      }
                      aria-label={`${product.active ? "Desativar" : "Ativar"} ${product.name}`}
                    />
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <ProductDialog
        open={productDialogOpen}
        onOpenChange={(open) => {
          setProductDialogOpen(open);
          if (!open) setEditingProduct(null);
        }}
        product={editingProduct}
        categories={categories}
        onSaved={handleProductSaved}
      />

      <DeleteProductDialog
        product={deletingProduct}
        onOpenChange={(open) => {
          if (!open) setDeletingProduct(null);
        }}
        onDeleted={handleProductDeleted}
      />

      <CategoryManagerDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        categories={categories}
        onChanged={() => loadData(false)}
      />
    </PageContainer>
  );
}
