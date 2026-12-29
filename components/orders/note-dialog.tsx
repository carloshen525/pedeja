"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CircleAlert, Eraser, Loader2, Save, StickyNote } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/services/api-client";
import { ordersService } from "@/services/orders.service";
import type { OrderDTO, OrderItemDTO } from "@/types/order";

interface NoteDialogProps {
  orderId: string;
  item: OrderItemDTO | null;
  onOpenChange: (open: boolean) => void;
  onUpdated: (order: OrderDTO) => void;
}

const MAX_NOTES_LENGTH = 200;

export function NoteDialog({
  orderId,
  item,
  onOpenChange,
  onUpdated,
}: NoteDialogProps) {
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setNotes(item.notes ?? "");
      setError(null);
      setSubmitting(false);
    }
  }, [item]);

  const open = item !== null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!item || submitting) return;

    const trimmed = notes.trim();

    if (trimmed === (item.notes ?? "")) {
      onOpenChange(false);
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const updated = await ordersService.updateItem(orderId, item.id, {
        notes: trimmed.length > 0 ? trimmed : null,
      });
      toast.success(
        trimmed.length > 0 ? "Observação salva." : "Observação removida.",
      );
      onUpdated(updated);
      onOpenChange(false);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar a observação. Tente novamente.",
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
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <StickyNote className="h-5 w-5" />
          </div>
          <DialogTitle>Observação do item</DialogTitle>
          <DialogDescription>
            {item ? (
              <>
                Personalize o preparo de{" "}
                <span className="font-semibold text-foreground">
                  {item.productName}
                </span>
                . A observação aparece na tela da cozinha.
              </>
            ) : (
              "Personalize o preparo do item."
            )}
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
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="item-notes">Observação</Label>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {notes.length}/{MAX_NOTES_LENGTH}
              </span>
            </div>
            <Textarea
              id="item-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value.slice(0, MAX_NOTES_LENGTH))}
              placeholder="Ex: sem cebola, sem gelo, bem passado, sem açúcar..."
              maxLength={MAX_NOTES_LENGTH}
              rows={4}
              autoFocus
              disabled={submitting}
              className="resize-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {["Sem cebola", "Sem gelo", "Bem passado", "Sem açúcar", "Para viagem"].map(
                (suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      setNotes((current) => {
                        const trimmedCurrent = current.trim();
                        const next = trimmedCurrent
                          ? `${trimmedCurrent}, ${suggestion.toLowerCase()}`
                          : suggestion;
                        return next.slice(0, MAX_NOTES_LENGTH);
                      })
                    }
                    className="rounded-full border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
                  >
                    + {suggestion}
                  </button>
                ),
              )}
            </div>
          </div>

          <DialogFooter className="pt-1 sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground sm:mr-auto"
              disabled={submitting || notes.length === 0}
              onClick={() => setNotes("")}
            >
              <Eraser />
              Limpar
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={submitting}>
                  Cancelar
                </Button>
              </DialogClose>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save />
                    Salvar observação
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
