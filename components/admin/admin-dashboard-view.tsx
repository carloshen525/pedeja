"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Ban,
  Building2,
  CircleCheck,
  CircleDollarSign,
  ClipboardList,
  Loader2,
  Package,
  RefreshCw,
  ScrollText,
  ShoppingBag,
  TrendingUp,
  Users,
} from "lucide-react";
import { AdminBarChart } from "@/components/admin/admin-charts";
import { StatCard } from "@/components/dashboard/stat-card";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminRealtime } from "@/hooks/use-admin-realtime";
import { auditActionLabel } from "@/lib/admin";
import { formatCurrency, formatDateTime, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { adminService } from "@/services/admin.service";
import type { AdminDashboardDTO } from "@/types/admin";

const ACTIVITY_SERIES = [
  { key: "orders", label: "Pedidos", colorVar: "--chart-1" },
  { key: "companies", label: "Novas empresas", colorVar: "--chart-2" },
  { key: "users", label: "Novos usuários", colorVar: "--chart-3" },
];

export function AdminDashboardView() {
  const { activityRevision } = useAdminRealtime();
  const [dashboard, setDashboard] = useState<AdminDashboardDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sequenceRef = useRef(0);
  const lastRevision = useRef(activityRevision);

  const loadDashboard = useCallback(async (silent = false) => {
    const sequence = ++sequenceRef.current;
    if (silent) setUpdating(true);
    else setLoading(true);
    setError(null);

    try {
      const fresh = await adminService.dashboard();
      if (sequence !== sequenceRef.current) return;
      setDashboard(fresh);
    } catch (requestError) {
      if (sequence !== sequenceRef.current) return;
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar os indicadores da plataforma.",
      );
    } finally {
      if (sequence === sequenceRef.current) {
        setLoading(false);
        setUpdating(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  useEffect(() => {
    if (activityRevision === lastRevision.current) return;
    lastRevision.current = activityRevision;
    const timer = window.setTimeout(() => void loadDashboard(true), 350);
    return () => window.clearTimeout(timer);
  }, [activityRevision, loadDashboard]);

  const maxTopOrders = useMemo(
    () => Math.max(1, ...(dashboard?.charts.topCompanies.map((item) => item.orders) ?? [1])),
    [dashboard],
  );

  if (loading && !dashboard) {
    return (
      <PageContainer>
        <PageHeader
          title="Visão geral da plataforma"
          description="Acompanhe empresas, uso e faturamento de todos os estabelecimentos."
        />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-[132px] rounded-2xl" />
          ))}
        </div>
        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <Skeleton className="h-[360px] rounded-2xl" />
          <Skeleton className="h-[360px] rounded-2xl xl:col-span-2" />
        </div>
      </PageContainer>
    );
  }

  if (error && !dashboard) {
    return (
      <PageContainer>
        <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-destructive/10 text-destructive">
            <Activity className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-xl font-bold tracking-tight">
            Não foi possível carregar o dashboard
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button
            type="button"
            className="mt-5"
            onClick={() => void loadDashboard(false)}
          >
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      </PageContainer>
    );
  }

  if (!dashboard) return null;

  const { totals, charts } = dashboard;

  return (
    <PageContainer>
      <PageHeader
        title="Visão geral da plataforma"
        description="Acompanhe empresas, uso e faturamento de todos os estabelecimentos em tempo real."
        actions={
          <>
            <span className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-3.5 text-xs font-medium text-muted-foreground">
              {updating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  Atualizando...
                </>
              ) : (
                <>
                  <CircleCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Sincronizado às {formatTime(dashboard.generatedAt)}
                </>
              )}
            </span>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void loadDashboard(true)}
              disabled={updating}
            >
              <RefreshCw className={cn(updating && "animate-spin")} />
              Atualizar
            </Button>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Empresas cadastradas"
          value={String(totals.companies)}
          helper="Estabelecimentos na plataforma"
          icon={Building2}
          tone="sky"
        />
        <StatCard
          label="Empresas ativas"
          value={String(totals.activeCompanies)}
          helper="Com acesso liberado no momento"
          icon={CircleCheck}
          tone="emerald"
        />
        <StatCard
          label="Empresas bloqueadas"
          value={String(totals.blockedCompanies)}
          helper="Acesso suspenso pelo master"
          icon={Ban}
          tone="rose"
        />
        <StatCard
          label="Usuários cadastrados"
          value={String(totals.users)}
          helper="Equipes de todas as empresas"
          icon={Users}
          tone="violet"
        />
        <StatCard
          label="Produtos cadastrados"
          value={String(totals.products)}
          helper="Catálogos de todas as empresas"
          icon={Package}
          tone="amber"
        />
        <StatCard
          label="Comandas criadas"
          value={String(totals.orders)}
          helper="Total histórico da plataforma"
          icon={ClipboardList}
          tone="orange"
        />
        <StatCard
          label="Pedidos realizados"
          value={String(totals.ordersWithItems)}
          helper="Comandas com itens lançados"
          icon={ShoppingBag}
          tone="sky"
        />
        <StatCard
          label="Faturamento geral"
          value={formatCurrency(totals.revenue)}
          helper="Total fechado no caixa em todas as empresas"
          icon={CircleDollarSign}
          tone="emerald"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              Crescimento de clientes
            </CardTitle>
            <CardDescription>
              Novas empresas cadastradas nos últimos 12 meses.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AdminBarChart
              data={charts.companyGrowth}
              series={[
                { key: "companies", label: "Novas empresas", colorVar: "--chart-1" },
              ]}
              height={250}
              allowDecimals={false}
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Pedidos por período</CardTitle>
            <CardDescription>
              Comandas criadas por dia nos últimos 14 dias em todas as empresas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AdminBarChart
              data={charts.ordersByDay}
              series={[{ key: "orders", label: "Pedidos", colorVar: "--chart-1" }]}
              height={250}
              allowDecimals={false}
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle>Atividade da plataforma</CardTitle>
              <CardDescription className="mt-1.5">
                Pedidos, novas empresas e novos usuários nos últimos 14 dias.
              </CardDescription>
            </div>
            <div className="hidden shrink-0 flex-wrap items-center gap-3 pt-1 text-[11px] font-medium text-muted-foreground sm:flex">
              {ACTIVITY_SERIES.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: `hsl(var(${item.colorVar}))` }}
                  />
                  {item.label}
                </span>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <AdminBarChart
              data={charts.activity}
              series={ACTIVITY_SERIES}
              stacked
              height={250}
              allowDecimals={false}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Empresas mais utilizadas</CardTitle>
            <CardDescription>
              Ranking por volume de comandas em toda a história.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {charts.topCompanies.length === 0 ? (
              <div className="flex h-[250px] flex-col items-center justify-center rounded-2xl border border-dashed bg-muted/20 px-5 text-center">
                <Building2 className="h-7 w-7 text-muted-foreground" />
                <p className="mt-3 text-sm font-semibold">
                  Nenhuma empresa com pedidos ainda
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  O ranking aparece quando as empresas começarem a usar o sistema.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {charts.topCompanies.map((company, index) => {
                  const width = Math.max(
                    6,
                    Math.round((company.orders / maxTopOrders) * 100),
                  );
                  return (
                    <div key={company.companyId}>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                            index === 0
                              ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/admin/empresas/${company.companyId}`}
                            className="block truncate text-sm font-semibold hover:text-primary"
                          >
                            {company.name}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {company.orders} {company.orders === 1 ? "comanda" : "comandas"} ·{" "}
                            {company.users} {company.users === 1 ? "usuário" : "usuários"} ·{" "}
                            {formatCurrency(company.revenue)}
                          </p>
                        </div>
                      </div>
                      <div className="ml-[38px] mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary/80 transition-all duration-500"
                          style={{ width: `${width}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ScrollText className="h-4 w-4 text-primary" />
                Atividade recente
              </CardTitle>
              <CardDescription className="mt-1.5">
                Últimos eventos administrativos e alterações importantes da plataforma.
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link href="/admin/logs">
                Ver todos os logs
                <ArrowRight />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {dashboard.recentActivity.length === 0 ? (
              <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                Nenhuma atividade administrativa registrada ainda.
              </p>
            ) : (
              <div className="grid gap-2.5 md:grid-cols-2">
                {dashboard.recentActivity.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 rounded-xl border bg-background px-3.5 py-3"
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Activity className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="text-sm font-semibold">
                          {auditActionLabel(log.action)}
                        </p>
                        <span className="text-[11px] text-muted-foreground">
                          {formatDateTime(log.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {log.description ?? "Sem descrição."}
                      </p>
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">
                        {log.actorName}
                        {log.companyName ? ` · ${log.companyName}` : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
