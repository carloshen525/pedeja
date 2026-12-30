"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CircleAlert, Loader2, Plus, UserRound, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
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
import { formatTableLabel } from "@/lib/order-display";
import { ApiClientError } from "@/services/api-client";
import { ordersService } from "@/services/orders.service";
import type { OrderDTO } from "@/types/order";

interface NewOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (order: OrderDTO) => void;
}

export function NewOrderDialog({
  open,
  onOpenChange,
  onCreated,
}: NewOrderDialogProps) {
  const [customerName, setCustomerName] = useState("");
  const [tableNumber, setTableNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setCustomerName("");
      setTableNumber("");
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);

    try {
      const order = await ordersService.create({
        customerName: customerName.trim() || null,
        tableNumber: tableNumber.trim() || null,
      });
      toast.success(`Comanda aberta · ${formatTableLabel(order.tableNumber)}.`);
      onCreated(order);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível abrir a comanda. Tente novamente.",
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
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Plus className="h-5 w-5" />
          </div>
          <DialogTitle>Nova comanda</DialogTitle>
          <DialogDescription>
            O número da comanda é gerado automaticamente. Os campos abaixo são
            opcionais.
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

          <div className="space-y-2">
            <Label htmlFor="new-order-customer">Nome do cliente</Label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="new-order-customer"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                placeholder="Ex: João, Maria..."
                maxLength={80}
                autoFocus
                autoComplete="off"
                disabled={submitting}
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="new-order-table">Mesa</Label>
            <div className="relative">
              <UtensilsCrossed className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="new-order-table"
                value={tableNumber}
                onChange={(event) => setTableNumber(event.target.value)}
                placeholder="Ex: 12, Balcão, Varanda..."
                maxLength={20}
                autoComplete="off"
                disabled={submitting}
                className="pl-10"
              />
            </div>
          </div>

          <p className="rounded-xl bg-muted/60 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            Depois de abrir, toque nos produtos para adicionar os itens
            imediatamente à comanda.
          </p>

          <DialogFooter className="pt-1">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={submitting}>
                Cancelar
              </Button>
            </DialogClose>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Abrindo...
                </>
              ) : (
                <>
                  <Plus />
                  Abrir comanda
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
