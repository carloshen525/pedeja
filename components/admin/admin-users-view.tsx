"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ExternalLink,
  Pencil,
  RefreshCw,
  Search,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AdminUserDialog } from "@/components/admin/admin-user-dialog";
import { ActiveStatusBadge } from "@/components/admin/status-badges";
import { Pagination } from "@/components/admin/pagination";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { RoleBadge } from "@/components/users/role-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
import {
  ROLE_LABELS,
  ROLE_PERMISSION_SUMMARY,
  TENANT_ROLES,
} from "@/lib/permissions";
import { formatDateTime } from "@/lib/format";
import { cn, initials } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { adminService, type AdminListResponse } from "@/services/admin.service";
import type { AdminUserDTO, CompanyOptionDTO } from "@/types/admin";

interface AdminUsersViewProps {
  initialCompanyId?: string;
}

export function AdminUsersView({ initialCompanyId }: AdminUsersViewProps) {
  const { activityRevision } = useAdminRealtime();
  const [data, setData] = useState<AdminListResponse<AdminUserDTO>>({
    items: [],
    pagination: { page: 1, pageSize: ADMIN_DEFAULT_PAGE_SIZE, total: 0, totalPages: 1 },
  });
  const [companies, setCompanies] = useState<CompanyOptionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState(initialCompanyId ?? "ALL");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search, 350);

  const [editingUser, setEditingUser] = useState<AdminUserDTO | null>(null);
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const togglingRef = useRef<Set<string>>(new Set());

  const sequenceRef = useRef(0);
  const initialRevision = useRef(activityRevision);

  const loadUsers = useCallback(
    async (silent = false) => {
      const sequence = ++sequenceRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const response = await adminService.users.list({
          page,
          pageSize: ADMIN_DEFAULT_PAGE_SIZE,
          search: debouncedSearch.trim() || undefined,
          companyId: companyFilter === "ALL" ? undefined : companyFilter,
          role: roleFilter,
          status: statusFilter,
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
            : "Não foi possível carregar os usuários.",
        );
      } finally {
        if (sequence === sequenceRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, debouncedSearch, companyFilter, roleFilter, statusFilter],
  );

  useEffect(() => {
    void loadUsers(false);
  }, [loadUsers]);

  useEffect(() => {
    adminService.companies
      .options()
      .then(setCompanies)
      .catch((requestError) => console.error("[admin] Falha ao carregar empresas:", requestError));
  }, []);

  useEffect(() => {
    if (activityRevision === initialRevision.current) return;
    const timer = window.setTimeout(() => void loadUsers(true), 550);
    return () => window.clearTimeout(timer);
  }, [activityRevision, loadUsers]);

  function markToggling(userId: string, pending: boolean) {
    if (pending) togglingRef.current.add(userId);
    else togglingRef.current.delete(userId);
    setTogglingIds(new Set(togglingRef.current));
  }

  async function handleToggleActive(user: AdminUserDTO, active: boolean) {
    if (togglingRef.current.has(user.id)) return;
    markToggling(user.id, true);
    try {
      const updated = await adminService.users.update(user.id, { active });
      setData((previous) => ({
        ...previous,
        items: previous.items.map((item) => (item.id === updated.id ? updated : item)),
      }));
      toast.success(
        active ? `"${user.name}" foi reativado.` : `"${user.name}" foi bloqueado.`,
      );
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível alterar o status do usuário.",
      );
    } finally {
      markToggling(user.id, false);
    }
  }

  function handleUserSaved(updated: AdminUserDTO) {
    setData((previous) => ({
      ...previous,
      items: previous.items.map((item) => (item.id === updated.id ? updated : item)),
    }));
    setEditingUser(null);
    void loadUsers(true);
  }

  const hasFilters =
    search.trim().length > 0 ||
    companyFilter !== "ALL" ||
    roleFilter !== "ALL" ||
    statusFilter !== "ALL";

  function clearFilters() {
    setSearch("");
    setCompanyFilter("ALL");
    setRoleFilter("ALL");
    setStatusFilter("ALL");
    setPage(1);
  }

  return (
    <PageContainer>
      <PageHeader
        title="Usuários"
        description="Visualize e gerencie todos os usuários das empresas cadastradas na plataforma."
        actions={
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="px-3.5"
            onClick={() => void loadUsers(true)}
            disabled={loading || refreshing}
            aria-label="Atualizar usuários"
            title="Atualizar usuários"
          >
            <RefreshCw className={cn(refreshing && "animate-spin")} />
          </Button>
        }
      />

      <Card className="mb-5 p-3.5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Buscar por nome, email, usuário ou empresa..."
              aria-label="Buscar usuários"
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

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:w-[540px]">
            <Select
              value={companyFilter}
              onValueChange={(value) => {
                setCompanyFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filtrar por empresa">
                <SelectValue placeholder="Empresa" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas as empresas</SelectItem>
                {companies.map((company) => (
                  <SelectItem key={company.id} value={company.id}>
                    {company.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={roleFilter}
              onValueChange={(value) => {
                setRoleFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filtrar por cargo">
                <SelectValue placeholder="Cargo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os cargos</SelectItem>
                {TENANT_ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as "ALL" | "ACTIVE" | "INACTIVE");
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filtrar por status" className="col-span-2 sm:col-span-1">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os status</SelectItem>
                <SelectItem value="ACTIVE">Ativos</SelectItem>
                <SelectItem value="INACTIVE">Bloqueados</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {hasFilters && !loading && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
            <span>
              {data.pagination.total}{" "}
              {data.pagination.total === 1 ? "usuário encontrado" : "usuários encontrados"}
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
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-1/4" />
              </div>
              <Skeleton className="h-7 w-24 rounded-full" />
            </div>
          ))}
        </Card>
      ) : error ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <p className="font-semibold">Não foi possível carregar os usuários</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button type="button" variant="outline" className="mt-5" onClick={() => void loadUsers(false)}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
            <Users className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-tight">
            {hasFilters ? "Nenhum usuário encontrado" : "Nenhum usuário cadastrado"}
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {hasFilters
              ? "Ajuste a busca ou os filtros para encontrar o que procura."
              : "Os usuários são criados junto com cada empresa ou pela área do cliente."}
          </p>
          {hasFilters && (
            <Button type="button" variant="outline" className="mt-5" onClick={clearFilters}>
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <>
          <Card className="hidden overflow-hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Usuário</TableHead>
                  <TableHead>Empresa</TableHead>
                  <TableHead>Cargo</TableHead>
                  <TableHead>Permissão</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Último acesso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((user) => {
                  const toggling = togglingIds.has(user.id);
                  return (
                    <TableRow key={user.id} className={cn(toggling && "opacity-70")}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-xs font-bold text-white">
                            {initials(user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="max-w-[180px] truncate font-semibold">{user.name}</p>
                            <p className="mt-0.5 max-w-[180px] truncate text-xs text-muted-foreground">
                              {user.email || `@${user.username}`}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {user.company ? (
                          <Link
                            href={`/admin/empresas/${user.company.id}`}
                            className="inline-flex max-w-[170px] items-center gap-1.5 truncate text-sm font-medium hover:text-primary"
                          >
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="truncate">{user.company.name}</span>
                          </Link>
                        ) : (
                          <span className="text-xs text-muted-foreground">Sem empresa</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <RoleBadge role={user.role} />
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">
                          {ROLE_PERMISSION_SUMMARY[user.role]}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Switch
                            checked={user.active}
                            disabled={toggling}
                            onCheckedChange={(checked) => void handleToggleActive(user, checked)}
                            aria-label={`${user.active ? "Bloquear" : "Ativar"} ${user.name}`}
                          />
                          <ActiveStatusBadge active={user.active} />
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {user.lastAccessAt ? formatDateTime(user.lastAccessAt) : "Nunca acessou"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          {user.company && (
                            <Button
                              asChild
                              variant="ghost"
                              size="icon-sm"
                              title="Ver empresa"
                              className="text-muted-foreground hover:text-foreground"
                            >
                              <Link
                                href={`/admin/empresas/${user.company.id}`}
                                aria-label={`Ver empresa de ${user.name}`}
                              >
                                <ExternalLink />
                              </Link>
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            title="Editar usuário"
                            aria-label={`Editar ${user.name}`}
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => setEditingUser(user)}
                          >
                            <Pencil />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Pagination
              pagination={data.pagination}
              onPageChange={setPage}
              disabled={refreshing}
              itemLabel="usuários"
            />
          </Card>

          <div className="space-y-3 lg:hidden">
            {data.items.map((user) => {
              const toggling = togglingIds.has(user.id);
              return (
                <Card key={user.id} className={cn("p-4", toggling && "opacity-70")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-xs font-bold text-white">
                        {initials(user.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold leading-snug">{user.name}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {user.email || `@${user.username}`}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <RoleBadge role={user.role} />
                          <ActiveStatusBadge active={user.active} />
                        </div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Editar ${user.name}`}
                      onClick={() => setEditingUser(user)}
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      <Pencil />
                    </Button>
                  </div>

                  <div className="mt-3 rounded-xl bg-muted/35 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Empresa</span>
                      {user.company ? (
                        <Link
                          href={`/admin/empresas/${user.company.id}`}
                          className="truncate font-medium text-primary hover:underline"
                        >
                          {user.company.name}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">Sem empresa</span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Permissão</span>
                      <span className="truncate font-medium">
                        {ROLE_PERMISSION_SUMMARY[user.role]}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Último acesso</span>
                      <span className="font-medium">
                        {user.lastAccessAt ? formatDateTime(user.lastAccessAt) : "Nunca acessou"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t pt-3">
                    <span className="text-xs font-semibold">
                      {user.active ? "Acesso liberado" : "Acesso bloqueado"}
                    </span>
                    <Switch
                      checked={user.active}
                      disabled={toggling}
                      onCheckedChange={(checked) => void handleToggleActive(user, checked)}
                      aria-label={`${user.active ? "Bloquear" : "Ativar"} ${user.name}`}
                    />
                  </div>
                </Card>
              );
            })}
            <Card className="overflow-hidden">
              <Pagination
                pagination={data.pagination}
                onPageChange={setPage}
                disabled={refreshing}
                itemLabel="usuários"
              />
            </Card>
          </div>
        </>
      )}

      <AdminUserDialog
        open={editingUser !== null}
        onOpenChange={(open) => {
          if (!open) setEditingUser(null);
        }}
        user={editingUser}
        onSaved={handleUserSaved}
      />
    </PageContainer>
  );
}
