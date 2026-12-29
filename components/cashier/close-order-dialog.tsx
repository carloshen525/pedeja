"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Banknote,
  Check,
  CircleAlert,
  CreditCard,
  Loader2,
  QrCode,
  Wallet,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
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
import { formatCurrency, formatOrderNumber } from "@/lib/format";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHOD_SHORT_LABELS,
} from "@/lib/payment-methods";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { ordersService } from "@/services/orders.service";
import type { OrderDTO, PaymentMethod } from "@/types/order";

interface PaymentOption {
  method: PaymentMethod;
  label: string;
  description: string;
  icon: LucideIcon;
}

const PAYMENT_OPTIONS: PaymentOption[] = [
  {
    method: "CASH",
    label: "Dinheiro",
    description: "Recebimento em espécie",
    icon: Banknote,
  },
  {
    method: "PIX",
    label: "PIX",
    description: "Transferência instantânea",
    icon: QrCode,
  },
  {
    method: "DEBIT_CARD",
    label: "Cartão Débito",
    description: "Cartão de débito",
    icon: CreditCard,
  },
  {
    method: "CREDIT_CARD",
    label: "Cartão Crédito",
    description: "Cartão de crédito",
    icon: WalletCards,
  },
];

interface CloseOrderDialogProps {
  order: OrderDTO | null;
  onOpenChange: (open: boolean) => void;
  onClosed: (order: OrderDTO) => void;
}

export function CloseOrderDialog({
  order,
  onOpenChange,
  onClosed,
}: CloseOrderDialogProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = order !== null;
  const orderId = order?.id ?? null;

  useEffect(() => {
    if (orderId) {
      setPaymentMethod(null);
      setError(null);
      setSubmitting(false);
    }
  }, [orderId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order || submitting) return;

    if (!paymentMethod) {
      setError("Selecione a forma de pagamento para fechar a comanda.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const closed = await ordersService.close(order.id, paymentMethod);
      toast.success(`Comanda ${formatOrderNumber(order.number)} fechada!`, {
        description: `${formatCurrency(closed.total)} em ${PAYMENT_METHOD_LABELS[paymentMethod]}.`,
      });
      onClosed(closed);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível fechar a comanda. Tente novamente.",
      );
      setSubmitting(false);
    }
  }

  const totalItems =
    order?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <Wallet className="h-5 w-5" />
          </div>
          <DialogTitle>
            Fechar comanda {order ? formatOrderNumber(order.number) : ""}
          </DialogTitle>
          <DialogDescription>
            Confira os itens, selecione a forma de pagamento e confirme o
            recebimento.
          </DialogDescription>
        </DialogHeader>

        {order && (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="rounded-2xl border bg-muted/35 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {order.customerName ||
                      (order.tableNumber
                        ? `Mesa ${order.tableNumber}`
                        : "Sem identificação")}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {totalItems} {totalItems === 1 ? "item" : "itens"}
                    {order.customerName && order.tableNumber
                      ? ` · Mesa ${order.tableNumber}`
                      : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Total a receber
                  </p>
                  <p className="mt-0.5 text-2xl font-bold tracking-tight">
                    {formatCurrency(order.total)}
                  </p>
                </div>
              </div>

              <ul className="mt-3 max-h-36 space-y-1.5 overflow-y-auto border-t pt-3 text-xs scrollbar-thin">
                {order.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3"
                  >
                    <span className="flex min-w-0 items-start gap-2">
                      <ProductImage
                        imageUrl={item.imageUrl}
                        thumbnailUrl={item.thumbnailUrl}
                        alt={item.productName}
                        sizes="32px"
                        className="h-8 w-8 shrink-0 rounded-md border"
                      />
                      <span className="min-w-0 text-muted-foreground">
                        <span className="font-bold text-foreground">
                          {item.quantity}×
                        </span>{" "}
                        {item.productName}
                        {item.notes && (
                          <span className="block text-amber-700 dark:text-amber-400">
                            obs: {item.notes}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatCurrency(item.total)}
                    </span>
                  </li>
                ))}
              </ul>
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

            <div>
              <p className="mb-2 text-sm font-semibold">Forma de pagamento</p>
              <div className="grid grid-cols-2 gap-2.5">
                {PAYMENT_OPTIONS.map((option) => {
                  const selected = paymentMethod === option.method;
                  return (
                    <button
                      key={option.method}
                      type="button"
                      disabled={submitting}
                      aria-pressed={selected}
                      onClick={() => {
                        setPaymentMethod(option.method);
                        setError(null);
                      }}
                      className={cn(
                        "relative flex items-start gap-2.5 rounded-xl border-2 p-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] disabled:opacity-60",
                        selected
                          ? "border-primary bg-primary/[0.06] shadow-sm"
                          : "border-border bg-background hover:border-primary/40 hover:bg-muted/40",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                          selected
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        <option.icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold leading-tight">
                          {PAYMENT_METHOD_SHORT_LABELS[option.method]}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-tight text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <DialogFooter className="pt-1">
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={submitting}>
                  Cancelar
                </Button>
              </DialogClose>
              <Button
                type="submit"
                variant="success"
                disabled={submitting || !paymentMethod}
                className="min-w-[190px]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Fechando...
                  </>
                ) : (
                  <>
                    <Check />
                    Confirmar fechamento
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
