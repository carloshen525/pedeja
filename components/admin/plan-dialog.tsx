"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CircleAlert, CreditCard, Loader2, Save } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/services/api-client";
import { adminService } from "@/services/admin.service";
import type { PlanDTO } from "@/types/admin";

interface PlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: PlanDTO | null;
  onSaved: (plan: PlanDTO) => void;
}

export function PlanDialog({ open, onOpenChange, plan, onSaved }: PlanDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [monthlyPrice, setMonthlyPrice] = useState("0.00");
  const [maxUsers, setMaxUsers] = useState("10");
  const [unlimitedUsers, setUnlimitedUsers] = useState(false);
  const [maxProducts, setMaxProducts] = useState("100");
  const [unlimitedProducts, setUnlimitedProducts] = useState(false);
  const [featuresText, setFeaturesText] = useState("");
  const [active, setActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSubmitting(false);
    if (plan) {
      setName(plan.name);
      setDescription(plan.description ?? "");
      setMonthlyPrice(plan.monthlyPrice.toFixed(2));
      setUnlimitedUsers(plan.maxUsers === null);
      setMaxUsers(plan.maxUsers !== null ? String(plan.maxUsers) : "10");
      setUnlimitedProducts(plan.maxProducts === null);
      setMaxProducts(plan.maxProducts !== null ? String(plan.maxProducts) : "100");
      setFeaturesText(plan.features.join("\n"));
      setActive(plan.active);
    } else {
      setName("");
      setDescription("");
      setMonthlyPrice("0.00");
      setMaxUsers("10");
      setUnlimitedUsers(false);
      setMaxProducts("100");
      setUnlimitedProducts(false);
      setFeaturesText("");
      setActive(true);
    }
  }, [open, plan]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedName = name.trim();
    const parsedPrice = Number(monthlyPrice.replace(",", "."));
    const parsedUsers = Number(maxUsers);
    const parsedProducts = Number(maxProducts);

    if (trimmedName.length < 2) {
      setError("Informe o nome do plano.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError("Informe um valor mensal válido.");
      return;
    }
    if (!unlimitedUsers && (!Number.isInteger(parsedUsers) || parsedUsers < 1)) {
      setError("O limite de usuários deve ser um número inteiro maior que zero.");
      return;
    }
    if (!unlimitedProducts && (!Number.isInteger(parsedProducts) || parsedProducts < 1)) {
      setError("O limite de produtos deve ser um número inteiro maior que zero.");
      return;
    }

    const features = featuresText
      .split(/\r?\n|,/)
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 20);

    const payload = {
      name: trimmedName,
      description: description.trim() || null,
      monthlyPrice: Math.round(parsedPrice * 100) / 100,
      maxUsers: unlimitedUsers ? null : parsedUsers,
      maxProducts: unlimitedProducts ? null : parsedProducts,
      features,
      active,
    };

    setError(null);
    setSubmitting(true);
    try {
      const saved = plan
        ? await adminService.plans.update(plan.id, payload)
        : await adminService.plans.create(payload);
      toast.success(plan ? "Plano atualizado com sucesso." : "Plano criado com sucesso.");
      onSaved(saved);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar o plano.",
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
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <CreditCard className="h-5 w-5" />
          </div>
          <DialogTitle>{plan ? "Editar plano" : "Novo plano"}</DialogTitle>
          <DialogDescription>
            Defina valor mensal, limites de uso e recursos. O pagamento ainda não
            é processado pela plataforma.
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

          <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
            <div className="space-y-2">
              <Label htmlFor="plan-name">Nome do plano</Label>
              <Input
                id="plan-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex: Premium"
                maxLength={60}
                autoFocus
                disabled={submitting}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="plan-price">Valor mensal</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                  R$
                </span>
                <Input
                  id="plan-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={monthlyPrice}
                  onChange={(event) => setMonthlyPrice(event.target.value)}
                  disabled={submitting}
                  className="pl-10 tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="plan-description">Descrição (opcional)</Label>
            <Input
              id="plan-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Ex: Para estabelecimentos em crescimento"
              maxLength={240}
              disabled={submitting}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border bg-muted/25 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="plan-max-users">Limite de usuários</Label>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <Switch
                    checked={unlimitedUsers}
                    onCheckedChange={setUnlimitedUsers}
                    disabled={submitting || unlimitedProducts}
                    aria-label="Usuários ilimitados"
                  />
                  Ilimitado
                </label>
              </div>
              <Input
                id="plan-max-users"
                type="number"
                min="1"
                step="1"
                value={unlimitedUsers ? "" : maxUsers}
                onChange={(event) => setMaxUsers(event.target.value)}
                placeholder={unlimitedUsers ? "Ilimitado" : "Ex: 15"}
                disabled={submitting || unlimitedUsers}
                className="tabular-nums"
              />
            </div>

            <div className="space-y-2 rounded-xl border bg-muted/25 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="plan-max-products">Limite de produtos</Label>
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <Switch
                    checked={unlimitedProducts}
                    onCheckedChange={setUnlimitedProducts}
                    disabled={submitting || unlimitedUsers}
                    aria-label="Produtos ilimitados"
                  />
                  Ilimitado
                </label>
              </div>
              <Input
                id="plan-max-products"
                type="number"
                min="1"
                step="1"
                value={unlimitedProducts ? "" : maxProducts}
                onChange={(event) => setMaxProducts(event.target.value)}
                placeholder={unlimitedProducts ? "Ilimitado" : "Ex: 300"}
                disabled={submitting || unlimitedProducts}
                className="tabular-nums"
              />
            </div>
          </div>
          <p className="-mt-1 text-[11px] leading-relaxed text-muted-foreground">
            O limite de usuários considera todos os usuários cadastrados na empresa;
            a ativação também respeita o limite de usuários ativos. Os limites são
            aplicados ao criar produtos ou usuários e ao ativar usuários.
          </p>

          <div className="space-y-2">
            <Label htmlFor="plan-features">Recursos disponíveis</Label>
            <Textarea
              id="plan-features"
              value={featuresText}
              onChange={(event) => setFeaturesText(event.target.value)}
              placeholder={"Um recurso por linha\nEx: Comandas em tempo real\nCatálogo com imagens"}
              rows={4}
              disabled={submitting}
              className="resize-none"
            />
            <p className="text-[11px] text-muted-foreground">
              Um recurso por linha (ou separados por vírgula). Até 20 recursos.
            </p>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-3.5 py-3">
            <div>
              <Label htmlFor="plan-active" className="cursor-pointer">
                Plano disponível
              </Label>
              <p className="mt-1 text-xs text-muted-foreground">
                Planos inativos não podem ser escolhidos para novas empresas.
              </p>
            </div>
            <Switch
              id="plan-active"
              checked={active}
              onCheckedChange={setActive}
              disabled={submitting}
            />
          </div>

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
                  Salvando...
                </>
              ) : (
                <>
                  <Save />
                  {plan ? "Salvar alterações" : "Criar plano"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
