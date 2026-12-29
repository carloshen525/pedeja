"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Building2,
  RefreshCw,
  ScrollText,
  Search,
  X,
} from "lucide-react";
import { Pagination } from "@/components/admin/pagination";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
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
import {
  AUDIT_ACTIONS,
  AUDIT_ACTION_LABELS,
  auditActionLabel,
} from "@/lib/admin";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { adminService, type AdminListResponse } from "@/services/admin.service";
import type { AuditLogDTO, CompanyOptionDTO } from "@/types/admin";

const LOG_PAGE_SIZE = 12;
const ACTION_OPTIONS = Object.values(AUDIT_ACTIONS);

export function AdminAuditLogsView() {
  const { activityRevision } = useAdminRealtime();
  const [data, setData] = useState<AdminListResponse<AuditLogDTO>>({
    items: [],
    pagination: { page: 1, pageSize: LOG_PAGE_SIZE, total: 0, totalPages: 1 },
  });
  const [companies, setCompanies] = useState<CompanyOptionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [companyFilter, setCompanyFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search, 350);

  const sequenceRef = useRef(0);
  const initialRevision = useRef(activityRevision);

  const loadLogs = useCallback(
    async (silent = false) => {
      const sequence = ++sequenceRef.current;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const response = await adminService.logs.list({
          page,
          pageSize: LOG_PAGE_SIZE,
          search: debouncedSearch.trim() || undefined,
          action: actionFilter === "ALL" ? undefined : actionFilter,
          companyId: companyFilter === "ALL" ? undefined : companyFilter,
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
            : "Não foi possível carregar os logs administrativos.",
        );
      } finally {
        if (sequence === sequenceRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, debouncedSearch, actionFilter, companyFilter],
  );

  useEffect(() => {
    void loadLogs(false);
  }, [loadLogs]);

  useEffect(() => {
    adminService.companies
      .options()
      .then(setCompanies)
      .catch((requestError) => console.error("[admin] Falha ao carregar empresas:", requestError));
  }, []);

  useEffect(() => {
    if (activityRevision === initialRevision.current) return;
    const timer = window.setTimeout(() => void loadLogs(true), 650);
    return () => window.clearTimeout(timer);
  }, [activityRevision, loadLogs]);

  const hasFilters =
    search.trim().length > 0 || actionFilter !== "ALL" || companyFilter !== "ALL";

  function clearFilters() {
    setSearch("");
    setActionFilter("ALL");
    setCompanyFilter("ALL");
    setPage(1);
  }

  return (
    <PageContainer>
      <PageHeader
        title="Logs administrativos"
        description="Auditoria de logins, alterações, bloqueios, acessos como empresa e configurações da plataforma."
        actions={
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="px-3.5"
            onClick={() => void loadLogs(true)}
            disabled={loading || refreshing}
            aria-label="Atualizar logs"
            title="Atualizar logs"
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
              placeholder="Buscar por responsável, empresa, ação ou descrição..."
              aria-label="Buscar logs"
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

          <div className="grid grid-cols-2 gap-2.5 xl:w-[430px]">
            <Select
              value={actionFilter}
              onValueChange={(value) => {
                setActionFilter(value);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filtrar por ação">
                <SelectValue placeholder="Ação" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas as ações</SelectItem>
                {ACTION_OPTIONS.map((action) => (
                  <SelectItem key={action} value={action}>
                    {AUDIT_ACTION_LABELS[action] ?? action}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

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
          </div>
        </div>

        {hasFilters && !loading && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
            <span>
              {data.pagination.total} {data.pagination.total === 1 ? "registro encontrado" : "registros encontrados"}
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
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
              <Skeleton className="h-5 w-24" />
            </div>
          ))}
        </Card>
      ) : error ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <p className="font-semibold">Não foi possível carregar os logs</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button type="button" variant="outline" className="mt-5" onClick={() => void loadLogs(false)}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
            <ScrollText className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-tight">Nenhum log encontrado</h3>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {hasFilters
              ? "Ajuste a busca ou os filtros para encontrar o que procura."
              : "As ações administrativas realizadas na plataforma aparecerão aqui."}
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
                  <TableHead>Data e hora</TableHead>
                  <TableHead>Usuário responsável</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Empresa</TableHead>
                  <TableHead>Descrição</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDateTime(log.createdAt)}
                    </TableCell>
                    <TableCell>
                      <p className="text-sm font-semibold">{log.actorName}</p>
                      {log.actorEmail && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{log.actorEmail}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="whitespace-nowrap font-medium">
                        {auditActionLabel(log.action)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {log.companyId && log.companyName ? (
                        <Link
                          href={`/admin/empresas/${log.companyId}`}
                          className="inline-flex max-w-[170px] items-center gap-1.5 truncate text-sm font-medium hover:text-primary"
                        >
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <span className="truncate">{log.companyName}</span>
                        </Link>
                      ) : (
                        <span className="text-xs text-muted-foreground">Plataforma</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="max-w-[360px] text-sm leading-snug text-muted-foreground">
                        {log.description ?? "—"}
                      </p>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              pagination={data.pagination}
              onPageChange={setPage}
              disabled={refreshing}
              itemLabel="registros"
            />
          </Card>

          <div className="space-y-3 lg:hidden">
            {data.items.map((log) => (
              <Card key={log.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <Badge variant="secondary" className="font-medium">
                    {auditActionLabel(log.action)}
                  </Badge>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  {log.description ?? "Sem descrição."}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-2.5 text-xs">
                  <span className="font-semibold">{log.actorName}</span>
                  {log.companyId && log.companyName && (
                    <Link
                      href={`/admin/empresas/${log.companyId}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {log.companyName}
                    </Link>
                  )}
                </div>
              </Card>
            ))}
            <Card className="overflow-hidden">
              <Pagination
                pagination={data.pagination}
                onPageChange={setPage}
                disabled={refreshing}
                itemLabel="registros"
              />
            </Card>
          </div>
        </>
      )}
    </PageContainer>
  );
}
