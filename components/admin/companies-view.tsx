"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Eye,
  Loader2,
  Lock,
  LockOpen,
  LogIn,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CompanyDialog } from "@/components/admin/company-dialog";
import { CompanyLogo } from "@/components/admin/company-logo";
import { Pagination } from "@/components/admin/pagination";
import {
  CompanyStatusBadge,
  SubscriptionStatusBadge,
} from "@/components/admin/status-badges";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminRealtime } from "@/hooks/use-admin-realtime";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ADMIN_DEFAULT_PAGE_SIZE } from "@/lib/admin";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { adminService, type AdminListResponse } from "@/services/admin.service";
import type { AdminCompanyDTO, PlanDTO } from "@/types/admin";

const EMPTY_DATA: AdminListResponse<AdminCompanyDTO> = {
  items: [],
  pagination: { page: 1, pageSize: ADMIN_DEFAULT_PAGE_SIZE, total: 0, totalPages: 1 },
};

export function AdminCompaniesView() {
  const { activityRevision } = useAdminRealtime();

  const [data, setData] = useState<AdminListResponse<AdminCompanyDTO>>(EMPTY_DATA);
  const [plans, setPlans] = useState<PlanDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "BLOCKED">("ALL");
  const [planFilter, setPlanFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search, 350);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<AdminCompanyDTO | null>(null);
  const [statusTarget, setStatusTarget] = useState<AdminCompanyDTO | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);

  const sequenceRef = useRef(0);
  const initialRevision = useRef(activityRevision);

  const loadCompanies = useCallback(
    async (silent = false) => {
      const sequence = ++sequenceRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const response = await adminService.companies.list({
          page,
          pageSize: ADMIN_DEFAULT_PAGE_SIZE,
          search: debouncedSearch.trim() || undefined,
          status: statusFilter,
          planId: planFilter === "ALL" ? undefined : planFilter,
        });
        if (sequence !== sequenceRef.current) return;
        setData(response);
        if (page > response.pagination.totalPages) {
          setPage(response.pagination.totalPages);
        }
      } catch (requestError) {
        if (sequence !== sequenceRef.current) return;
        setError(
          requestError instanceof ApiClientError
            ? requestError.message
            : "Não foi possível carregar as empresas.",
        );
      } finally {
        if (sequence === sequenceRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, debouncedSearch, statusFilter, planFilter],
  );

  useEffect(() => {
    void loadCompanies(false);
  }, [loadCompanies]);

  useEffect(() => {
    adminService.plans
      .list()
      .then(setPlans)
      .catch((requestError) => {
        console.error("[admin] Falha ao carregar planos:", requestError);
      });
  }, []);

  useEffect(() => {
    if (activityRevision === initialRevision.current) return;
    const timer = window.setTimeout(() => void loadCompanies(true), 500);
    return () => window.clearTimeout(timer);
  }, [activityRevision, loadCompanies]);

  function openNewCompany() {
    setEditingCompany(null);
    setDialogOpen(true);
  }

  function openEditCompany(company: AdminCompanyDTO) {
    setEditingCompany(company);
    setDialogOpen(true);
  }

  function handleSaved() {
    setDialogOpen(false);
    setEditingCompany(null);
    void loadCompanies(true);
  }

  async function handleImpersonate(company: AdminCompanyDTO) {
    if (impersonatingId) return;
    setImpersonatingId(company.id);
    try {
      const response = await adminService.companies.impersonate(company.id);
      window.location.assign(response.redirectTo || "/dashboard");
    } catch (requestError) {
      setImpersonatingId(null);
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível entrar como empresa.",
      );
    }
  }

  async function handleConfirmStatus() {
    if (!statusTarget || statusUpdating) return;
    const nextStatus = statusTarget.status === "ACTIVE" ? "BLOCKED" : "ACTIVE";
    setStatusUpdating(true);
    try {
      await adminService.companies.update(statusTarget.id, { status: nextStatus });
      toast.success(
        nextStatus === "BLOCKED"
          ? `"${statusTarget.name}" foi bloqueada.`
          : `"${statusTarget.name}" foi reativada.`,
      );
      setStatusTarget(null);
      void loadCompanies(true);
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

  const hasFilters =
    search.trim().length > 0 || statusFilter !== "ALL" || planFilter !== "ALL";

  function clearFilters() {
    setSearch("");
    setStatusFilter("ALL");
    setPlanFilter("ALL");
    setPage(1);
  }

  return (
    <PageContainer>
      <PageHeader
        title="Empresas"
        description="Gerencie os estabelecimentos cadastrados, planos, assinaturas e status de acesso."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void loadCompanies(true)}
              disabled={loading || refreshing}
              aria-label="Atualizar empresas"
              title="Atualizar empresas"
              className="px-3.5"
            >
              <RefreshCw className={cn(refreshing && "animate-spin")} />
            </Button>
            <Button type="button" size="lg" onClick={openNewCompany}>
              <Plus />
              Nova empresa
            </Button>
          </>
        }
      />

      <Card className="mb-5 p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Buscar por empresa, responsável, email ou telefone..."
              aria-label="Buscar empresas"
              className="pl-10 pr-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Limpar busca"
                className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:w-[360px]">
            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as "ALL" | "ACTIVE" | "BLOCKED");
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filtrar por status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os status</SelectItem>
                <SelectItem value="ACTIVE">Empresas ativas</SelectItem>
                <SelectItem value="BLOCKED">Empresas bloqueadas</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={planFilter}
              onValueChange={(value) => {
                setPlanFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filtrar por plano">
                <SelectValue placeholder="Plano" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os planos</SelectItem>
                {plans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {hasFilters && !loading && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
            <span>
              {data.pagination.total}{" "}
              {data.pagination.total === 1 ? "empresa encontrada" : "empresas encontradas"}
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold text-primary hover:underline"
            >
              Limpar filtros
            </button>
          </div>
        )}
      </Card>

      {loading ? (
        <Card className="space-y-3 p-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4">
              <Skeleton className="h-11 w-11 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-1/4" />
              </div>
              <Skeleton className="h-7 w-20 rounded-full" />
            </div>
          ))}
        </Card>
      ) : error ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <p className="font-semibold">Não foi possível carregar as empresas</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button
            type="button"
            variant="outline"
            className="mt-5"
            onClick={() => void loadCompanies(false)}
          >
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
            <Building2 className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-tight">
            {hasFilters ? "Nenhuma empresa encontrada" : "Nenhuma empresa cadastrada"}
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {hasFilters
              ? "Ajuste a busca ou os filtros para encontrar o que procura."
              : "Cadastre o primeiro cliente para começar a administrar a plataforma."}
          </p>
          {hasFilters ? (
            <Button type="button" variant="outline" className="mt-5" onClick={clearFilters}>
              Limpar filtros
            </Button>
          ) : (
            <Button type="button" className="mt-5" onClick={openNewCompany}>
              <Plus />
              Nova empresa
            </Button>
          )}
        </div>
      ) : (
        <>
          <Card className="hidden overflow-hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Empresa</TableHead>
                  <TableHead>Responsável</TableHead>
                  <TableHead>Plano</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Cadastro</TableHead>
                  <TableHead>Último acesso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((company) => (
                  <TableRow key={company.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <CompanyLogo name={company.name} logoUrl={company.logoUrl} />
                        <div className="min-w-0">
                          <Link
                            href={`/admin/empresas/${company.id}`}
                            className="block max-w-[220px] truncate font-semibold hover:text-primary"
                          >
                            {company.name}
                          </Link>
                          <p className="mt-0.5 max-w-[220px] truncate text-xs text-muted-foreground">
                            {company.email}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="max-w-[160px] truncate text-sm font-medium">
                        {company.responsibleName}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {company.phone || "Sem telefone"}
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-medium">
                        {company.plan?.name ?? "Sem plano"}
                      </p>
                      <div className="mt-1">
                        <SubscriptionStatusBadge status={company.subscriptionStatus} />
                      </div>
                    </TableCell>
                    <TableCell>
                      <CompanyStatusBadge status={company.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDate(company.createdAt)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {company.lastAccessAt
                        ? formatDateTime(company.lastAccessAt)
                        : "Nunca acessou"}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          asChild
                          variant="ghost"
                          size="icon-sm"
                          title="Visualizar detalhes"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Link
                            href={`/admin/empresas/${company.id}`}
                            aria-label={`Ver detalhes de ${company.name}`}
                          >
                            <Eye />
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          title="Editar empresa"
                          aria-label={`Editar ${company.name}`}
                          className="text-muted-foreground hover:text-foreground"
                          onClick={() => openEditCompany(company)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          title="Entrar como empresa"
                          aria-label={`Entrar como ${company.name}`}
                          className="text-primary hover:bg-primary/10"
                          disabled={impersonatingId === company.id}
                          onClick={() => void handleImpersonate(company)}
                        >
                          {impersonatingId === company.id ? (
                            <Loader2 className="animate-spin" />
                          ) : (
                            <LogIn />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          title={company.status === "ACTIVE" ? "Bloquear empresa" : "Ativar empresa"}
                          aria-label={
                            company.status === "ACTIVE"
                              ? `Bloquear ${company.name}`
                              : `Ativar ${company.name}`
                          }
                          className={cn(
                            "text-muted-foreground",
                            company.status === "ACTIVE"
                              ? "hover:bg-destructive/10 hover:text-destructive"
                              : "hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400",
                          )}
                          onClick={() => setStatusTarget(company)}
                        >
                          {company.status === "ACTIVE" ? <Lock /> : <LockOpen />}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              pagination={data.pagination}
              onPageChange={setPage}
              disabled={refreshing}
              itemLabel="empresas"
            />
          </Card>

          <div className="space-y-3 lg:hidden">
            {data.items.map((company) => (
              <Card key={company.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <CompanyLogo name={company.name} logoUrl={company.logoUrl} className="h-12 w-12" />
                    <div className="min-w-0">
                      <Link
                        href={`/admin/empresas/${company.id}`}
                        className="block truncate font-semibold leading-snug hover:text-primary"
                      >
                        {company.name}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {company.email}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <CompanyStatusBadge status={company.status} />
                        <SubscriptionStatusBadge status={company.subscriptionStatus} />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted/35 p-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Responsável</p>
                    <p className="mt-0.5 truncate font-medium">{company.responsibleName}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Plano</p>
                    <p className="mt-0.5 truncate font-medium">
                      {company.plan?.name ?? "Sem plano"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Cadastro</p>
                    <p className="mt-0.5 font-medium">{formatDate(company.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Último acesso</p>
                    <p className="mt-0.5 font-medium">
                      {company.lastAccessAt
                        ? formatDateTime(company.lastAccessAt)
                        : "Nunca acessou"}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/admin/empresas/${company.id}`}>
                      <Eye />
                      Detalhes
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditCompany(company)}
                  >
                    <Pencil />
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-primary"
                    disabled={impersonatingId === company.id}
                    onClick={() => void handleImpersonate(company)}
                  >
                    {impersonatingId === company.id ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <LogIn />
                    )}
                    Entrar
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn(
                      company.status === "ACTIVE"
                        ? "text-destructive"
                        : "text-emerald-600 dark:text-emerald-400",
                    )}
                    onClick={() => setStatusTarget(company)}
                  >
                    {company.status === "ACTIVE" ? <Lock /> : <LockOpen />}
                    {company.status === "ACTIVE" ? "Bloquear" : "Ativar"}
                  </Button>
                </div>
              </Card>
            ))}
            <Card className="overflow-hidden">
              <Pagination
                pagination={data.pagination}
                onPageChange={setPage}
                disabled={refreshing}
                itemLabel="empresas"
              />
            </Card>
          </div>
        </>
      )}

      <CompanyDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingCompany(null);
        }}
        company={editingCompany}
        plans={plans}
        onSaved={handleSaved}
      />

      <Dialog
        open={statusTarget !== null}
        onOpenChange={(open) => {
          if (!open && !statusUpdating) setStatusTarget(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div
              className={cn(
                "mb-1 flex h-11 w-11 items-center justify-center rounded-2xl",
                statusTarget?.status === "ACTIVE"
                  ? "bg-destructive/10 text-destructive"
                  : "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
              )}
            >
              {statusTarget?.status === "ACTIVE" ? (
                <Lock className="h-5 w-5" />
              ) : (
                <LockOpen className="h-5 w-5" />
              )}
            </div>
            <DialogTitle>
              {statusTarget?.status === "ACTIVE"
                ? "Bloquear empresa"
                : "Reativar empresa"}
            </DialogTitle>
            <DialogDescription>
              {statusTarget?.status === "ACTIVE"
                ? `Os usuários de "${statusTarget?.name}" perderão o acesso ao sistema imediatamente, inclusive sessões abertas. Os dados são preservados.`
                : `Os usuários de "${statusTarget?.name}" poderão fazer login e voltar a usar o sistema normalmente.`}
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
              variant={statusTarget?.status === "ACTIVE" ? "destructive" : "success"}
              disabled={statusUpdating}
              onClick={() => void handleConfirmStatus()}
            >
              {statusUpdating ? (
                <>
                  <Loader2 className="animate-spin" />
                  Atualizando...
                </>
              ) : statusTarget?.status === "ACTIVE" ? (
                <>
                  <Lock />
                  Bloquear empresa
                </>
              ) : (
                <>
                  <LockOpen />
                  Reativar empresa
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
