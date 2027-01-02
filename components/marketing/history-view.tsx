"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CircleAlert, Clock, History, RefreshCw, Search } from "lucide-react";
import { Pagination } from "@/components/admin/pagination";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { MarketingTabs } from "@/components/marketing/marketing-tabs";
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
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import type {
  CampaignDTO,
  CampaignRecipientStatusValue,
  HistoryListResponse,
} from "@/types/marketing-intelligent";

const STATUS_META: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Pendente", className: "bg-muted text-muted-foreground" },
  SCHEDULED: {
    label: "Agendada",
    className: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
  },
  SENDING: {
    label: "Enviando",
    className: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  },
  SENT: {
    label: "Enviada",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  DELIVERED: {
    label: "Entregue",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  READ: {
    label: "Lida",
    className: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300",
  },
  FAILED: {
    label: "Falhou",
    className: "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
  },
  SKIPPED: {
    label: "Ignorada",
    className: "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  CANCELED: {
    label: "Cancelada",
    className: "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
};

function formatReplyTime(seconds: number | null): string {
  if (seconds === null) return "";
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}min`;
  return `${Math.floor(seconds / 3600)}h`;
}

export function HistoryView() {
  const [data, setData] = useState<HistoryListResponse | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [campaignId, setCampaignId] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 400);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await marketingIntelligentService.getHistory({
          page,
          pageSize: 50,
          campaignId: campaignId === "ALL" ? undefined : campaignId,
          status: status === "ALL" ? undefined : status,
          search: debouncedSearch.trim() || undefined,
        }),
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar o histórico.",
      );
    } finally {
      setLoading(false);
    }
  }, [campaignId, debouncedSearch, page, status]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void marketingIntelligentService
      .listCampaigns({ page: 1, pageSize: 100 })
      .then((response) => setCampaigns(response.items))
      .catch(() => setCampaigns([]));
  }, []);

  useEffect(() => {
    setPage(1);
  }, [campaignId, status, debouncedSearch]);

  return (
    <PageContainer>
      <MarketingTabs />
      <PageHeader
        title="Histórico de campanhas"
        description="Registro completo de cada cliente, campanha, mensagem, horário, status, ID da Evolution API, instância utilizada, resposta e conversão obtida."
        actions={
          <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw />
            Atualizar
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por cliente, telefone ou campanha..."
              className="pl-9"
              aria-label="Buscar no histórico"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={campaignId} onValueChange={setCampaignId}>
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas as campanhas</SelectItem>
                {campaigns.map((campaign) => (
                  <SelectItem key={campaign.id} value={campaign.id}>
                    {campaign.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os status</SelectItem>
                {Object.entries(STATUS_META).map(([value, meta]) => (
                  <SelectItem key={value} value={value as CampaignRecipientStatusValue}>
                    {meta.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {loading && !data ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <CircleAlert className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-semibold">Não foi possível carregar o histórico</p>
            <p className="max-w-md text-xs text-muted-foreground">{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw />
              Tentar novamente
            </Button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
              <History className="h-8 w-8" />
            </span>
            <h3 className="text-lg font-bold">Nenhum registro no histórico</h3>
            <p className="max-w-md text-sm text-muted-foreground">
              Ative uma campanha e aguarde o processamento da fila para ver cada envio
              registrado aqui.
            </p>
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[160px]">Cliente</TableHead>
                  <TableHead className="min-w-[150px]">Campanha</TableHead>
                  <TableHead className="min-w-[220px]">Mensagem</TableHead>
                  <TableHead className="min-w-[130px]">Horário</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="min-w-[150px]">ID Evolution</TableHead>
                  <TableHead>Instância</TableHead>
                  <TableHead>Resposta</TableHead>
                  <TableHead className="min-w-[120px] text-right">Conversão</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((row) => {
                  const meta = STATUS_META[row.status] ?? STATUS_META.PENDING;
                  return (
                    <TableRow key={row.recipientId}>
                      <TableCell>
                        <p className="text-xs font-semibold">{row.contactName || "Sem nome"}</p>
                        <p className="font-mono text-[10px] text-muted-foreground">{row.phone}</p>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={`/marketing/campanhas/${row.campaignId}`}
                          className="text-xs font-semibold hover:text-primary hover:underline"
                        >
                          {row.campaignName}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <p
                          className="line-clamp-2 max-w-[260px] whitespace-pre-wrap text-[11px] leading-snug text-muted-foreground"
                          title={row.message ?? ""}
                        >
                          {row.message || "—"}
                        </p>
                        {row.lastError && (
                          <p className="mt-0.5 line-clamp-1 text-[10px] text-destructive">
                            {row.lastError}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-[11px] text-muted-foreground">
                        {row.sentAt ? (
                          formatDateTime(row.sentAt)
                        ) : row.scheduledAt ? (
                          <span title="Agendada">Agendada {formatDateTime(row.scheduledAt)}</span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn("whitespace-nowrap text-[10px]", meta.className)}
                        >
                          {meta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[10px] text-muted-foreground">
                        {row.evolutionMessageId || "—"}
                      </TableCell>
                      <TableCell className="text-[11px]">
                        {row.instanceName || "—"}
                      </TableCell>
                      <TableCell className="text-[11px]">
                        {row.repliedAt ? (
                          <>
                            <span className="font-semibold">
                              {formatReplyTime(row.replyTimeSeconds)}
                            </span>
                            <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Clock className="h-2.5 w-2.5" />
                              {formatDateTime(row.repliedAt)}
                            </p>
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {row.conversionOrders > 0 ? (
                          <>
                            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(row.conversionRevenue)}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {row.conversionOrders} pedido(s)
                            </p>
                          </>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Pagination
              pagination={data.pagination}
              onPageChange={setPage}
              disabled={loading}
              itemLabel="registros"
            />
          </>
        )}
      </Card>
    </PageContainer>
  );
}
