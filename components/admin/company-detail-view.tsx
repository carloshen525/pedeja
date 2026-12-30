"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  LockOpen,
  LogIn,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  ScrollText,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { CompanyDialog } from "@/components/admin/company-dialog";
import { CompanyLogo } from "@/components/admin/company-logo";
import {
  CompanyStatusBadge,
  SubscriptionStatusBadge,
} from "@/components/admin/status-badges";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { RoleBadge } from "@/components/users/role-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminRealtime } from "@/hooks/use-admin-realtime";
import { auditActionLabel } from "@/lib/admin";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
} from "@/lib/format";
import { formatTableLabel } from "@/lib/order-display";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { adminService } from "@/services/admin.service";
import type {
  AdminCompanyDetailDTO,
  AdminCompanyDTO,
  PlanDTO,
} from "@/types/admin";

interface CompanyDetailViewProps {
  companyId: string;
}

function limitLabel(used: number, limit: number | null): string {
  return limit === null ? `${used} / ilimitado` : `${used} / ${limit}`;
}

export function CompanyDetailView({ companyId }: CompanyDetailViewProps) {
  const { activityRevision } = useAdminRealtime();
  const [company, setCompany] = useState<AdminCompanyDetailDTO | null>(null);
  const [plans, setPlans] = useState<PlanDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [impersonating, setImpersonating] = useState(false);

  const sequenceRef = useRef(0);
  const initialRevision = useRef(activityRevision);

  const loadCompany = useCallback(
    async (silent = false) => {
      const sequence = ++sequenceRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const fresh = await adminService.companies.get(companyId);
        if (sequence !== sequenceRef.current) return;
        setCompany(fresh);
      } catch (requestError) {
        if (sequence !== sequenceRef.current) return;
        setError(
          requestError instanceof ApiClientError
            ? requestError.message
            : "Não foi possível carregar os detalhes da empresa.",
        );
      } finally {
        if (sequence === sequenceRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [companyId],
  );

  useEffect(() => {
    void loadCompany(false);
    adminService.plans
      .list()
      .then(setPlans)
      .catch((requestError) => console.error("[admin] Falha ao carregar planos:", requestError));
  }, [loadCompany]);

  useEffect(() => {
    if (activityRevision === initialRevision.current) return;
    const timer = window.setTimeout(() => void loadCompany(true), 500);
    return () => window.clearTimeout(timer);
  }, [activityRevision, loadCompany]);

  async function handleImpersonate() {
    if (!company || impersonating) return;
    setImpersonating(true);
    try {
      const response = await adminService.companies.impersonate(company.id);
      window.location.assign(response.redirectTo || "/dashboard");
    } catch (requestError) {
      setImpersonating(false);
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível entrar como empresa.",
      );
    }
  }

  async function handleConfirmStatus() {
    if (!company || statusUpdating) return;
    const nextStatus = company.status === "ACTIVE" ? "BLOCKED" : "ACTIVE";
    setStatusUpdating(true);
    try {
      await adminService.companies.update(company.id, { status: nextStatus });
      toast.success(
        nextStatus === "BLOCKED"
          ? `"${company.name}" foi bloqueada.`
          : `"${company.name}" foi reativada.`,
      );
      setStatusDialogOpen(false);
      void loadCompany(true);
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível alterar o status da empresa.",
      );
    } finally {
      setStatusUpdating(false);
    }
  }

  if (loading && !company) {
    return (
      <PageContainer>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-5 h-28 w-full rounded-2xl" />
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-5 h-72 w-full rounded-2xl" />
      </PageContainer>
    );
  }

  if (error || !company) {
    return (
      <PageContainer>
        <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <Building2 className="h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 text-xl font-bold">Empresa não encontrada</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {error ?? "Não foi possível localizar esta empresa."}
          </p>
          <Button asChild variant="outline" className="mt-5">
            <Link href="/admin/empresas">
              <ArrowLeft />
              Voltar para empresas
            </Link>
          </Button>
        </div>
      </PageContainer>
    );
  }

  const plan = plans.find((item) => item.id === company.plan?.id) ?? null;

  return (
    <PageContainer>
      <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3 text-muted-foreground">
        <Link href="/admin/empresas">
          <ArrowLeft />
          Todas as empresas
        </Link>
      </Button>

      <PageHeader
        title={company.name}
        description={`Empresa cadastrada em ${formatDate(company.createdAt)} · Último acesso ${
          company.lastAccessAt ? formatDateTime(company.lastAccessAt) : "nunca"
        }`}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="px-3.5"
              onClick={() => void loadCompany(true)}
              disabled={refreshing}
              aria-label="Atualizar dados da empresa"
            >
              <RefreshCw className={cn(refreshing && "animate-spin")} />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setEditOpen(true)}
            >
              <Pencil />
              Editar
            </Button>
            <Button
              type="button"
              variant={company.status === "ACTIVE" ? "outline" : "success"}
              size="lg"
              onClick={() => setStatusDialogOpen(true)}
            >
              {company.status === "ACTIVE" ? <Lock /> : <LockOpen />}
              {company.status === "ACTIVE" ? "Bloquear" : "Reativar"}
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() => void handleImpersonate()}
              disabled={impersonating}
            >
              {impersonating ? <Loader2 className="animate-spin" /> : <LogIn />}
              {impersonating ? "Entrando..." : "Entrar como empresa"}
            </Button>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <CompanyLogo
                  name={company.name}
                  logoUrl={company.logoUrl}
                  className="h-16 w-16 rounded-2xl"
                  textClassName="text-base"
                />
                <div className="min-w-0">
                  <h2 className="text-xl font-bold tracking-tight">{company.name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Responsável: <span className="font-medium text-foreground">{company.responsibleName}</span>
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <CompanyStatusBadge status={company.status} />
                    <SubscriptionStatusBadge status={company.subscriptionStatus} />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 border-t pt-5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex items-start gap-2.5 rounded-xl bg-muted/35 p-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Email</p>
                  <p className="mt-0.5 truncate text-sm font-medium">{company.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl bg-muted/35 p-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Telefone</p>
                  <p className="mt-0.5 truncate text-sm font-medium">{company.phone || "Não informado"}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl bg-muted/35 p-3">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Último acesso</p>
                  <p className="mt-0.5 truncate text-sm font-medium">
                    {company.lastAccessAt ? formatDateTime(company.lastAccessAt) : "Nunca acessou"}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-4 w-4 text-primary" />
              Plano e assinatura
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Plano atual</span>
              <span className="font-semibold">{company.plan?.name ?? "Sem plano"}</span>
            </div>
            {plan && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Valor mensal</span>
                  <span className="font-semibold">{formatCurrency(plan.monthlyPrice)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Limite de usuários</span>
                  <span className="font-medium">{limitLabel(company.counts.users, plan.maxUsers)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Limite de produtos</span>
                  <span className="font-medium">{limitLabel(company.counts.products, plan.maxProducts)}</span>
                </div>
              </>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Início</span>
              <span className="font-medium">
                {company.subscriptionStartDate ? formatDate(company.subscriptionStartDate) : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Vencimento</span>
              <span className="font-medium">
                {company.subscriptionEndDate ? formatDate(company.subscriptionEndDate) : "Sem vencimento"}
              </span>
            </div>
            {plan && plan.features.length > 0 && (
              <div className="border-t pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Recursos do plano
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-muted-foreground">
                  {plan.features.slice(0, 5).map((feature) => (
                    <li key={feature} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Usuários</p>
          <p className="mt-1 text-2xl font-bold">{formatNumber(company.counts.users)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Produtos</p>
          <p className="mt-1 text-2xl font-bold">{formatNumber(company.counts.products)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Comandas criadas</p>
          <p className="mt-1 text-2xl font-bold">{formatNumber(company.counts.orders)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-muted-foreground">Faturamento fechado</p>
          <p className="mt-1 text-2xl font-bold text-primary">{formatCurrency(company.revenueClosed)}</p>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-primary" />
                Usuários da empresa
              </CardTitle>
              <CardDescription className="mt-1">
                {company.users.length} {company.users.length === 1 ? "usuário cadastrado" : "usuários cadastrados"}.
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link href={`/admin/usuarios?companyId=${company.id}`}>
                Gerenciar
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {company.users.length === 0 ? (
              <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                Nenhum usuário cadastrado nesta empresa.
              </p>
            ) : (
              <div className="divide-y">
                {company.users.map((user) => (
                  <div key={user.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-xs font-bold text-muted-foreground">
                      {user.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {user.email || `@${user.username}`}
                      </p>
                    </div>
                    <RoleBadge role={user.role} />
                    <span
                      className={cn(
                        "text-[11px] font-semibold",
                        user.active
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground",
                      )}
                    >
                      {user.active ? "Ativo" : "Bloqueado"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Últimas comandas</CardTitle>
            <CardDescription>Movimentação recente do estabelecimento.</CardDescription>
          </CardHeader>
          <CardContent>
            {company.recentOrders.length === 0 ? (
              <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                Nenhuma comanda criada ainda.
              </p>
            ) : (
              <div className="divide-y">
                {company.recentOrders.map((order) => (
                  <div key={order.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="flex h-9 min-w-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-muted px-2 text-xs font-bold">
                      {formatTableLabel(order.tableNumber)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {order.customerName || "Sem identificação"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <OrderStatusBadge status={order.status} />
                    <span className="w-20 shrink-0 text-right text-sm font-bold tabular-nums">
                      {formatCurrency(order.total)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <ScrollText className="h-4 w-4 text-primary" />
                Histórico administrativo
              </CardTitle>
              <CardDescription className="mt-1">
                Ações administrativas relacionadas a esta empresa.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {company.recentLogs.length === 0 ? (
              <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                Nenhum registro administrativo para esta empresa.
              </p>
            ) : (
              <div className="space-y-2">
                {company.recentLogs.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-background px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{auditActionLabel(log.action)}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {log.description ?? "Sem descrição."}
                      </p>
                    </div>
                    <div className="shrink-0 text-right text-[11px] text-muted-foreground">
                      <p className="font-medium text-foreground">{log.actorName}</p>
                      <p>{formatDateTime(log.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <CompanyDialog
        open={editOpen}
        onOpenChange={(open) => setEditOpen(open)}
        company={company as AdminCompanyDTO}
        plans={plans}
        onSaved={(saved) => {
          setEditOpen(false);
          setCompany((previous) =>
            previous
              ? {
                  ...previous,
                  ...saved,
                  revenueClosed: previous.revenueClosed,
                  users: previous.users,
                  recentOrders: previous.recentOrders,
                  recentLogs: previous.recentLogs,
                }
              : previous,
          );
          void loadCompany(true);
        }}
      />

      <Dialog open={statusDialogOpen} onOpenChange={(open) => !statusUpdating && setStatusDialogOpen(open)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div
              className={cn(
                "mb-1 flex h-11 w-11 items-center justify-center rounded-2xl",
                company.status === "ACTIVE"
                  ? "bg-destructive/10 text-destructive"
                  : "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
              )}
            >
              {company.status === "ACTIVE" ? <Lock className="h-5 w-5" /> : <LockOpen className="h-5 w-5" />}
            </div>
            <DialogTitle>
              {company.status === "ACTIVE" ? "Bloquear empresa" : "Reativar empresa"}
            </DialogTitle>
            <DialogDescription>
              {company.status === "ACTIVE"
                ? `Os usuários de "${company.name}" perderão o acesso imediatamente, inclusive sessões abertas. Os dados são preservados.`
                : `Os usuários de "${company.name}" poderão fazer login e voltar a usar o sistema normalmente.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={statusUpdating}>
                Cancelar
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant={company.status === "ACTIVE" ? "destructive" : "success"}
              disabled={statusUpdating}
              onClick={() => void handleConfirmStatus()}
            >
              {statusUpdating ? (
                <>
                  <Loader2 className="animate-spin" />
                  Atualizando...
                </>
              ) : company.status === "ACTIVE" ? (
                "Bloquear empresa"
              ) : (
                "Reativar empresa"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
