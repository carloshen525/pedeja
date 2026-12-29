"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CreditCard,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Users,
  Package,
} from "lucide-react";
import { PlanDialog } from "@/components/admin/plan-dialog";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminRealtime } from "@/hooks/use-admin-realtime";
import { formatCurrency, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { adminService } from "@/services/admin.service";
import type { PlanDTO } from "@/types/admin";

export function AdminPlansView() {
  const { activityRevision } = useAdminRealtime();
  const [plans, setPlans] = useState<PlanDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanDTO | null>(null);

  const sequenceRef = useRef(0);
  const initialRevision = useRef(activityRevision);

  const loadPlans = useCallback(async (silent = false) => {
    const sequence = ++sequenceRef.current;
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const fresh = await adminService.plans.list();
      if (sequence !== sequenceRef.current) return;
      setPlans(fresh);
    } catch (requestError) {
      if (sequence !== sequenceRef.current) return;
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar os planos.",
      );
    } finally {
      if (sequence === sequenceRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadPlans(false);
  }, [loadPlans]);

  useEffect(() => {
    if (activityRevision === initialRevision.current) return;
    const timer = window.setTimeout(() => void loadPlans(true), 500);
    return () => window.clearTimeout(timer);
  }, [activityRevision, loadPlans]);

  function openNewPlan() {
    setEditingPlan(null);
    setDialogOpen(true);
  }

  function openEditPlan(plan: PlanDTO) {
    setEditingPlan(plan);
    setDialogOpen(true);
  }

  function handleSaved() {
    setDialogOpen(false);
    setEditingPlan(null);
    void loadPlans(true);
  }

  return (
    <PageContainer>
      <PageHeader
        title="Planos"
        description="Estruture os planos da plataforma com valores, limites de uso e recursos. A cobrança automática poderá ser integrada futuramente."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="px-3.5"
              onClick={() => void loadPlans(true)}
              disabled={loading || refreshing}
              aria-label="Atualizar planos"
              title="Atualizar planos"
            >
              <RefreshCw className={cn(refreshing && "animate-spin")} />
            </Button>
            <Button type="button" size="lg" onClick={openNewPlan}>
              <Plus />
              Novo plano
            </Button>
          </>
        }
      />

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-[340px] rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <p className="font-semibold">Não foi possível carregar os planos</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button type="button" variant="outline" className="mt-5" onClick={() => void loadPlans(false)}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      ) : plans.length === 0 ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
            <CreditCard className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-tight">Nenhum plano cadastrado</h3>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            Crie o primeiro plano para poder vincular novas empresas.
          </p>
          <Button type="button" className="mt-5" onClick={openNewPlan}>
            <Plus />
            Novo plano
          </Button>
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              className={cn(
                "relative flex flex-col overflow-hidden transition-all hover:shadow-md",
                !plan.active && "opacity-80",
              )}
            >
              {plan.name === "Premium" && plan.active && (
                <div className="absolute right-4 top-4">
                  <Badge className="gap-1 bg-primary/10 text-primary hover:bg-primary/10">
                    <Sparkles className="h-3 w-3" />
                    Mais popular
                  </Badge>
                </div>
              )}
              <div className="flex-1 p-5 sm:p-6">
                <div className="flex items-center gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <CreditCard className="h-5 w-5" />
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      plan.active
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                        : "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
                    )}
                  >
                    {plan.active ? "Disponível" : "Inativo"}
                  </Badge>
                </div>

                <h3 className="mt-4 text-xl font-bold tracking-tight">{plan.name}</h3>
                <p className="mt-1 min-h-[40px] text-sm leading-relaxed text-muted-foreground">
                  {plan.description || "Sem descrição."}
                </p>

                <div className="mt-4 flex items-end gap-1.5">
                  <span className="text-3xl font-bold tracking-tight">
                    {formatCurrency(plan.monthlyPrice)}
                  </span>
                  <span className="pb-1 text-xs font-medium text-muted-foreground">/mês</span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border bg-muted/25 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <Users className="h-3.5 w-3.5" />
                      Usuários
                    </div>
                    <p className="mt-1 text-sm font-bold">
                      {plan.maxUsers === null ? "Ilimitados" : `Até ${formatNumber(plan.maxUsers)}`}
                    </p>
                  </div>
                  <div className="rounded-xl border bg-muted/25 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      <Package className="h-3.5 w-3.5" />
                      Produtos
                    </div>
                    <p className="mt-1 text-sm font-bold">
                      {plan.maxProducts === null ? "Ilimitados" : `Até ${formatNumber(plan.maxProducts)}`}
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Recursos disponíveis
                  </p>
                  {plan.features.length === 0 ? (
                    <p className="mt-2 text-xs text-muted-foreground">Nenhum recurso listado.</p>
                  ) : (
                    <ul className="mt-2.5 space-y-2">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2 text-sm">
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                          <span className="leading-snug">{feature}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t bg-muted/25 px-5 py-3.5">
                <span className="text-xs text-muted-foreground">
                  <span className="font-bold text-foreground">{plan.companiesCount}</span>{" "}
                  {plan.companiesCount === 1 ? "empresa vinculada" : "empresas vinculadas"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openEditPlan(plan)}
                >
                  <Pencil />
                  Editar plano
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <PlanDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingPlan(null);
        }}
        plan={editingPlan}
        onSaved={handleSaved}
      />
    </PageContainer>
  );
}
