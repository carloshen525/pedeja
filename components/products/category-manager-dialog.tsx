"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Loader2, Plus, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/services/api-client";
import { productsService } from "@/services/products.service";
import type { CategoryDTO } from "@/types/product";

interface CategoryManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: CategoryDTO[];
  onChanged: () => Promise<void> | void;
}

export function CategoryManagerDialog({
  open,
  onOpenChange,
  categories,
  onChanged,
}: CategoryManagerDialogProps) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName("");
      setCreating(false);
      setDeletingId(null);
    }
  }, [open]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;

    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("Informe o nome da categoria com pelo menos 2 caracteres.");
      return;
    }

    setCreating(true);
    try {
      await productsService.createCategory(trimmed);
      toast.success(`Categoria "${trimmed}" criada.`);
      setName("");
      await onChanged();
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível criar a categoria.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(category: CategoryDTO) {
    if (deletingId) return;

    setDeletingId(category.id);
    try {
      await productsService.deleteCategory(category.id);
      toast.success(`Categoria "${category.name}" excluída.`);
      await onChanged();
    } catch (error) {
      toast.error(
        error instanceof ApiClientError
          ? error.message
          : "Não foi possível excluir a categoria.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Tags className="h-5 w-5" />
          </div>
          <DialogTitle>Categorias</DialogTitle>
          <DialogDescription>
            Organize o catálogo. Só é possível excluir categorias sem produtos
            vinculados.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreate} className="flex gap-2">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nome da nova categoria"
            maxLength={40}
            disabled={creating}
            aria-label="Nome da nova categoria"
          />
          <Button type="submit" disabled={creating} className="shrink-0">
            {creating ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Plus />
            )}
            Adicionar
          </Button>
        </form>

        <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1 scrollbar-thin">
          {categories.length === 0 ? (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              Nenhuma categoria cadastrada.
            </p>
          ) : (
            categories.map((category) => {
              const hasProducts = (category.productCount ?? 0) > 0;
              const deleting = deletingId === category.id;

              return (
                <div
                  key={category.id}
                  className="flex items-center justify-between gap-3 rounded-xl border bg-background px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{category.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {category.productCount ?? 0}{" "}
                      {(category.productCount ?? 0) === 1
                        ? "produto vinculado"
                        : "produtos vinculados"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={hasProducts || deleting}
                    onClick={() => void handleDelete(category)}
                    title={
                      hasProducts
                        ? "Altere os produtos desta categoria antes de excluí-la."
                        : "Excluir categoria"
                    }
                    aria-label={`Excluir categoria ${category.name}`}
                    className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    {deleting ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Trash2 />
                    )}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
