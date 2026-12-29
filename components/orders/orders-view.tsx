"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList, Plus } from "lucide-react";
import { toast } from "sonner";
import { NewOrderDialog } from "@/components/orders/new-order-dialog";
import { OrderDetail } from "@/components/orders/order-detail";
import { OrderList } from "@/components/orders/order-list";
import { ProductCatalog } from "@/components/orders/product-catalog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useRealtime } from "@/hooks/use-realtime";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { ordersService } from "@/services/orders.service";
import { productsService } from "@/services/products.service";
import type { OrderDTO } from "@/types/order";
import type { ProductDTO } from "@/types/product";

interface OrdersViewProps {
  initialOrderId?: string;
  initialNewOrder?: boolean;
}

export function OrdersView({
  initialOrderId,
  initialNewOrder = false,
}: OrdersViewProps) {
  const { orders, applyOrder, catalogRevision } = useRealtime();

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(() =>
    initialOrderId && orders.some((order) => order.id === initialOrderId)
      ? initialOrderId
      : null,
  );
  const [newOrderOpen, setNewOrderOpen] = useState(initialNewOrder);
  const [pickerOpen, setPickerOpen] = useState(false);

  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const loadSequence = useRef(0);
  const initialCatalogRevision = useRef(catalogRevision);
  const autoSelected = useRef(false);

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  const loadProducts = useCallback(async (showLoading = true) => {
    const sequence = ++loadSequence.current;
    if (showLoading) setProductsLoading(true);
    setProductsError(null);

    try {
      const list = await productsService.list(false);
      if (sequence !== loadSequence.current) return;
      setProducts(list);
    } catch (error) {
      if (sequence !== loadSequence.current) return;
      setProductsError(
        error instanceof ApiClientError
          ? error.message
          : "Verifique sua conexão e tente novamente.",
      );
    } finally {
      if (sequence === loadSequence.current) setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts(true);
  }, [loadProducts]);

  useEffect(() => {
    if (catalogRevision === initialCatalogRevision.current) return;
    const timer = window.setTimeout(() => void loadProducts(false), 150);
    return () => window.clearTimeout(timer);
  }, [catalogRevision, loadProducts]);

  useEffect(() => {
    if (selectedOrderId && !orders.some((order) => order.id === selectedOrderId)) {
      setSelectedOrderId(null);
    }
  }, [orders, selectedOrderId]);

  useEffect(() => {
    if (!selectedOrder) setPickerOpen(false);
  }, [selectedOrder]);

  useEffect(() => {
    if (autoSelected.current) return;
    autoSelected.current = true;

    if (selectedOrderId || initialNewOrder) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1280px)").matches &&
      orders.length > 0
    ) {
      setSelectedOrderId(orders[0].id);
    }
  }, [initialNewOrder, orders, selectedOrderId]);

  const clearQueryParams = useCallback(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.has("new") || url.searchParams.has("order")) {
      url.searchParams.delete("new");
      url.searchParams.delete("order");
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  }, []);

  function handleSelectOrder(orderId: string) {
    setSelectedOrderId(orderId);
    clearQueryParams();
  }

  function handleBack() {
    setSelectedOrderId(null);
  }

  function handleNewOrderOpenChange(open: boolean) {
    setNewOrderOpen(open);
    if (!open) clearQueryParams();
  }

  function handleOrderCreated(order: OrderDTO) {
    applyOrder(order);
    setSelectedOrderId(order.id);
    setNewOrderOpen(false);
    clearQueryParams();
  }

  async function handleSelectProduct(product: ProductDTO) {
    if (!selectedOrder) {
      toast.info("Selecione ou abra uma comanda antes de adicionar produtos.");
      return;
    }

    try {
      const updated = await ordersService.addItem(selectedOrder.id, {
        productId: product.id,
        quantity: 1,
      });
      applyOrder(updated);
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível adicionar o produto. Tente novamente.",
      );
    }
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col overflow-hidden p-3 sm:p-4 lg:p-6">
      <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3 sm:mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              Comandas
            </h2>
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full border bg-card px-2.5 text-[11px] font-semibold text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {orders.length} {orders.length === 1 ? "ativa" : "ativas"}
            </span>
          </div>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
            Abra uma comanda, toque nos produtos e acompanhe o preparo em tempo
            real.
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          onClick={() => setNewOrderOpen(true)}
          className="shrink-0"
        >
          <Plus />
          Nova comanda
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 gap-4 xl:gap-5">
        <aside
          className={cn(
            "min-h-0 w-full flex-col lg:w-[270px] lg:shrink-0 xl:w-[280px] 2xl:w-[310px]",
            selectedOrder ? "hidden lg:flex" : "flex",
          )}
        >
          <OrderList
            orders={orders}
            selectedOrderId={selectedOrderId}
            onSelect={handleSelectOrder}
            onNewOrder={() => setNewOrderOpen(true)}
          />
        </aside>

        <section
          className={cn(
            "min-h-0 min-w-0 flex-1 flex-col",
            selectedOrder ? "flex" : "hidden lg:flex",
          )}
        >
          {selectedOrder ? (
            <OrderDetail
              order={selectedOrder}
              onBack={handleBack}
              onOpenCatalog={() => setPickerOpen(true)}
              onOrderUpdated={applyOrder}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed bg-card/50 p-8 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
                <ClipboardList className="h-7 w-7" />
              </span>
              <h3 className="mt-4 text-lg font-semibold">
                Selecione uma comanda
              </h3>
              <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
                Escolha uma comanda na lista ao lado ou abra uma nova para
                começar a lançar os produtos.
              </p>
              <Button
                type="button"
                size="lg"
                className="mt-5"
                onClick={() => setNewOrderOpen(true)}
              >
                <Plus />
                Nova comanda
              </Button>
            </div>
          )}
        </section>

        <aside className="hidden min-h-0 w-[330px] shrink-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-soft xl:flex 2xl:w-[380px]">
          <ProductCatalog
            products={products}
            loading={productsLoading}
            error={productsError}
            onRetry={() => void loadProducts(true)}
            onSelectProduct={(product) => void handleSelectProduct(product)}
          />
        </aside>
      </div>

      <NewOrderDialog
        open={newOrderOpen}
        onOpenChange={handleNewOrderOpenChange}
        onCreated={handleOrderCreated}
      />

      <Sheet open={pickerOpen} onOpenChange={setPickerOpen}>
        <SheetContent
          side="right"
          className="w-full max-w-md gap-0 border-l p-0 sm:max-w-md"
        >
          <SheetTitle className="sr-only">Adicionar produtos</SheetTitle>
          <SheetDescription className="sr-only">
            Selecione produtos do catálogo para adicionar à comanda selecionada.
          </SheetDescription>
          <ProductCatalog
            products={products}
            loading={productsLoading}
            error={productsError}
            onRetry={() => void loadProducts(true)}
            onSelectProduct={(product) => void handleSelectProduct(product)}
            pickerMode
            className="h-full"
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
