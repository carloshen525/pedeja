"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CircleAlert, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import type { CampaignTemplateDTO } from "@/types/marketing-intelligent";

interface TemplateManagerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: CampaignTemplateDTO[];
  onChanged: () => Promise<void> | void;
  onSelected?: (template: CampaignTemplateDTO) => void;
}

export function TemplateManagerDialog({
  open,
  onOpenChange,
  templates,
  onChanged,
  onSelected,
}: TemplateManagerDialogProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setName("");
      setDescription("");
      setBody("");
      setError(null);
    }
  }, [open]);

  function startEdit(template: CampaignTemplateDTO) {
    setEditingId(template.id);
    setName(template.name);
    setDescription(template.description ?? "");
    setBody(template.body);
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setDescription("");
    setBody("");
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (name.trim().length < 2) {
      setError("Informe um nome para o modelo.");
      return;
    }
    if (!body.trim()) {
      setError("Informe a mensagem do modelo.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        body: body.trim(),
      };
      const saved = editingId
        ? await marketingIntelligentService.updateTemplate(editingId, payload)
        : await marketingIntelligentService.createTemplate(payload);
      await onChanged();
      toast.success(editingId ? "Modelo atualizado." : "Modelo criado.");
      onSelected?.(saved);
      resetForm();
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar o modelo.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(template: CampaignTemplateDTO) {
    if (deletingId) return;
    if (!window.confirm(`Excluir o modelo "${template.name}"?`)) return;
    setDeletingId(template.id);
    try {
      await marketingIntelligentService.deleteTemplate(template.id);
      await onChanged();
      if (editingId === template.id) resetForm();
      toast.success("Modelo excluído.");
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível excluir o modelo.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Modelos de mensagem</DialogTitle>
          <DialogDescription>
            Crie diversos modelos reutilizáveis com variáveis como {"{{primeiro_nome}}"} e{" "}
            {"{{link}}"}. Selecione um modelo no editor para preencher a campanha.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Modelos salvos ({templates.length})
            </p>
            <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1 scrollbar-thin">
              {templates.length === 0 ? (
                <div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">
                  Nenhum modelo cadastrado. Crie o primeiro ao lado.
                </div>
              ) : (
                templates.map((template) => (
                  <div
                    key={template.id}
                    className="rounded-xl border bg-background p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{template.name}</p>
                        {template.description && (
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                            {template.description}
                          </p>
                        )}
                      </div>
                      {!template.active && (
                        <Badge variant="outline" className="shrink-0 text-[10px]">
                          Inativo
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-2 whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground">
                      {template.body}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {onSelected && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            onSelected(template);
                            onOpenChange(false);
                          }}
                        >
                          Usar na campanha
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => startEdit(template)}
                      >
                        <Pencil />
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        disabled={deletingId === template.id}
                        onClick={() => void handleDelete(template)}
                      >
                        {deletingId === template.id ? (
                          <Loader2 className="animate-spin" />
                        ) : (
                          <Trash2 />
                        )}
                        Excluir
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {editingId ? "Editar modelo" : "Novo modelo"}
              </p>
              {editingId && (
                <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                  <X />
                  Cancelar edição
                </Button>
              )}
            </div>
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="template-name">Nome do modelo</Label>
              <Input
                id="template-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex: Reativação de clientes"
                maxLength={80}
                disabled={saving}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="template-description">Descrição (opcional)</Label>
              <Input
                id="template-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Quando usar este modelo"
                maxLength={300}
                disabled={saving}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="template-body">Mensagem</Label>
              <Textarea
                id="template-body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder="Olá {{primeiro_nome}}, ..."
                rows={7}
                maxLength={4000}
                disabled={saving}
              />
              <p className="text-[11px] text-muted-foreground">
                Variáveis: {"{{nome}}"}, {"{{primeiro_nome}}"}, {"{{empresa}}"},{" "}
                {"{{telefone}}"}, {"{{data}}"}, {"{{hora}}"}, {"{{ultimo_pedido}}"},{" "}
                {"{{dias_sem_comprar}}"}, {"{{valor_ultimo_pedido}}"}, {"{{link}}"}.
              </p>
            </div>
            <Button type="submit" disabled={saving} className="w-full">
              {saving ? (
                <Loader2 className="animate-spin" />
              ) : editingId ? (
                <Save />
              ) : (
                <Plus />
              )}
              {saving ? "Salvando..." : editingId ? "Salvar modelo" : "Criar modelo"}
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
