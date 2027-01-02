"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CircleAlert,
  Copy,
  Eye,
  FileText,
  Loader2,
  Megaphone,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Pagination } from "@/components/admin/pagination";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { CampaignFormDialog } from "@/components/marketing/campaign-form-dialog";
import { MarketingTabs } from "@/components/marketing/marketing-tabs";
import { TemplateManagerDialog } from "@/components/marketing/template-manager-dialog";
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
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import type {
  CampaignDTO,
  CampaignStatusValue,
  CampaignTemplateDTO,
  PaginationDTO,
  WhatsAppInstanceDTO,
} from "@/types/marketing-intelligent";

const STATUS_META: Record<CampaignStatusValue, { label: string; className: string }> = {
  DRAFT: {
    label: "Rascunho",
    className:
      "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  ACTIVE: {
    label: "Ativa",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  PAUSED: {
    label: "Pausada",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  },
  FINISHED: {
    label: "Finalizada",
    className:
      "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
  },
};

const SEGMENT_LABELS: Record<string, string> = {
  ALL: "Todos os clientes",
  INACTIVE: "Clientes inativos",
  FREQUENT: "Clientes frequentes",
  VIP: "Clientes VIP",
  NO_PURCHASE_DAYS: "Sem comprar há X dias",
  NEW: "Clientes novos",
};

const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function scheduleSummary(campaign: CampaignDTO): string {
  const days = campaign.weekdays
    .slice()
    .sort()
    .map((day) => WEEKDAY_SHORT[day] ?? "")
    .join(", ");
  const period =
    campaign.startDate || campaign.endDate
      ? `${campaign.startDate ?? "hoje"} → ${campaign.endDate ?? "sem fim"}`
      : "Início imediato";
  return `${period} · ${campaign.startTime}–${campaign.endTime} · ${days}`;
}

export function CampaignsView() {
  const [campaigns, setCampaigns] = useState<CampaignDTO[]>([]);
  const [pagination, setPagination] = useState<PaginationDTO>({
    page: 1,
    pageSize: 50,
    total: 0,
    totalPages: 1,
  });
  const [instances, setInstances] = useState<WhatsAppInstanceDTO[]>([]);
  const [templates, setTemplates] = useState<CampaignTemplateDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<"ALL" | CampaignStatusValue>("ALL");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 400);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<CampaignDTO | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await marketingIntelligentService.listCampaigns({
        page,
        pageSize: 50,
        status: status === "ALL" ? undefined : status,
        search: debouncedSearch.trim() || undefined,
      });
      setCampaigns(response.items);
      setPagination(response.pagination);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar as campanhas.",
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, status]);

  const loadAuxiliary = useCallback(async () => {
    try {
      const [instanceList, templateList] = await Promise.all([
        marketingIntelligentService.listInstances(),
        marketingIntelligentService.listTemplates(),
      ]);
      setInstances(instanceList);
      setTemplates(templateList);
    } catch {
      // dados auxiliares não bloqueiam a listagem
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadAuxiliary();
  }, [loadAuxiliary]);

  useEffect(() => {
    setPage(1);
  }, [status, debouncedSearch]);

  async function runAction(
    campaign: CampaignDTO,
    action: () => Promise<unknown>,
    successMessage: string,
  ) {
    if (busyId) return;
    setBusyId(campaign.id);
    try {
      await action();
      toast.success(successMessage);
      await load();
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível concluir a ação.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const hasConnectedInstance = instances.some((instance) => instance.status === "CONNECTED");

  return (
    <PageContainer>
      <MarketingTabs />
      <PageHeader
        title="Campanhas"
        description="Crie, ative e acompanhe campanhas automáticas no WhatsApp com segmentação, agendamento e rastreamento completo."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setTemplatesOpen(true)}
            >
              <FileText />
              Modelos de mensagem
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() => {
                setEditingCampaign(null);
                setFormOpen(true);
              }}
            >
              <Plus />
              Nova campanha
            </Button>
          </>
        }
      />

      {!hasConnectedInstance && instances.length > 0 && (
        <div className="mb-6 flex flex-col gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Nenhuma instância do WhatsApp está conectada agora. Você pode criar e ativar
              campanhas, mas os envios só começam quando uma instância estiver conectada.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/configuracoes/whatsapp">Configurar WhatsApp</Link>
          </Button>
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar campanha..."
              className="pl-9"
              aria-label="Buscar campanha"
            />
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={status}
              onValueChange={(value) => setStatus(value as "ALL" | CampaignStatusValue)}
            >
              <SelectTrigger className="w-[170px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os status</SelectItem>
                <SelectItem value="DRAFT">Rascunho</SelectItem>
                <SelectItem value="ACTIVE">Ativa</SelectItem>
                <SelectItem value="PAUSED">Pausada</SelectItem>
                <SelectItem value="FINISHED">Finalizada</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => void load()}
              aria-label="Atualizar lista"
              title="Atualizar lista"
            >
              <RefreshCw />
            </Button>
          </div>
        </div>

        {loading && campaigns.length === 0 ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-16 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Megaphone className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-semibold">Não foi possível carregar as campanhas</p>
            <p className="max-w-md text-xs text-muted-foreground">{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw />
              Tentar novamente
            </Button>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
              <Megaphone className="h-8 w-8" />
            </span>
            <h3 className="text-lg font-bold">Nenhuma campanha encontrada</h3>
            <p className="max-w-md text-sm text-muted-foreground">
              Crie campanhas para reativar clientes, divulgar promoções e medir exatamente
              quanto faturou cada ação.
            </p>
            <Button
              type="button"
              onClick={() => {
                setEditingCampaign(null);
                setFormOpen(true);
              }}
            >
              <Plus />
              Nova campanha
            </Button>
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Campanha</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="min-w-[180px]">Público</TableHead>
                  <TableHead className="min-w-[230px]">Agendamento</TableHead>
                  <TableHead className="text-right">Enviadas</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">Receita</TableHead>
                  <TableHead className="text-right">Conversão</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaigns.map((campaign) => {
                  const meta = STATUS_META[campaign.status];
                  const metrics = campaign.metrics;
                  const busy = busyId === campaign.id;
                  return (
                    <TableRow key={campaign.id}>
                      <TableCell>
                        <Link
                          href={`/marketing/campanhas/${campaign.id}`}
                          className="font-semibold hover:text-primary hover:underline"
                        >
                          {campaign.name}
                        </Link>
                        <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                          {campaign.trackingCode}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn("whitespace-nowrap", meta.className)}>
                          {meta.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-medium">
                          {SEGMENT_LABELS[campaign.segment] ?? campaign.segment}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {campaign.totalAudience > 0
                            ? `${formatNumber(campaign.totalAudience)} clientes na ativação`
                            : "Audiência calculada na ativação"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="text-[11px] leading-snug text-muted-foreground">
                          {scheduleSummary(campaign)}
                        </p>
                        {campaign.launchedAt && (
                          <p className="mt-0.5 text-[10px] text-muted-foreground">
                            Ativada em {formatDateTime(campaign.launchedAt)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold">
                        {formatNumber(metrics?.sent ?? 0)}
                        {metrics && metrics.scheduled > 0 && (
                          <p className="text-[10px] font-normal text-muted-foreground">
                            {formatNumber(metrics.scheduled)} agendadas
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold">
                        {formatNumber(metrics?.orders ?? 0)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(metrics?.revenue ?? 0)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold">
                        {(metrics?.conversionRate ?? 0).toFixed(1)}%
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button asChild variant="ghost" size="icon-sm" title="Ver detalhes">
                            <Link href={`/marketing/campanhas/${campaign.id}`} aria-label="Ver detalhes">
                              <Eye />
                            </Link>
                          </Button>
                          {campaign.status === "DRAFT" && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Editar campanha"
                                disabled={busy}
                                onClick={() => {
                                  setEditingCampaign(campaign);
                                  setFormOpen(true);
                                }}
                              >
                                <Pencil />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Ativar campanha"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(
                                    campaign,
                                    () => marketingIntelligentService.activateCampaign(campaign.id),
                                    "Campanha ativada e envios agendados.",
                                  )
                                }
                              >
                                {busy ? <Loader2 className="animate-spin" /> : <Play />}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Excluir rascunho"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                disabled={busy}
                                onClick={() => {
                                  if (!window.confirm(`Excluir o rascunho "${campaign.name}"?`)) return;
                                  void runAction(
                                    campaign,
                                    () => marketingIntelligentService.deleteCampaign(campaign.id),
                                    "Campanha excluída.",
                                  );
                                }}
                              >
                                <Trash2 />
                              </Button>
                            </>
                          )}
                          {campaign.status === "ACTIVE" && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Pausar campanha"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(
                                    campaign,
                                    () => marketingIntelligentService.pauseCampaign(campaign.id),
                                    "Campanha pausada.",
                                  )
                                }
                              >
                                {busy ? <Loader2 className="animate-spin" /> : <Pause />}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Finalizar campanha"
                                disabled={busy}
                                onClick={() => {
                                  if (!window.confirm(`Finalizar a campanha "${campaign.name}"? Envios pendentes serão cancelados.`)) return;
                                  void runAction(
                                    campaign,
                                    () => marketingIntelligentService.finishCampaign(campaign.id),
                                    "Campanha finalizada.",
                                  );
                                }}
                              >
                                <CheckCircle2 />
                              </Button>
                            </>
                          )}
                          {campaign.status === "PAUSED" && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Retomar campanha"
                                disabled={busy}
                                onClick={() =>
                                  void runAction(
                                    campaign,
                                    () => marketingIntelligentService.activateCampaign(campaign.id),
                                    "Campanha retomada.",
                                  )
                                }
                              >
                                {busy ? <Loader2 className="animate-spin" /> : <Play />}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                title="Finalizar campanha"
                                disabled={busy}
                                onClick={() => {
                                  if (!window.confirm(`Finalizar a campanha "${campaign.name}"?`)) return;
                                  void runAction(
                                    campaign,
                                    () => marketingIntelligentService.finishCampaign(campaign.id),
                                    "Campanha finalizada.",
                                  );
                                }}
                              >
                                <CheckCircle2 />
                              </Button>
                            </>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            title="Duplicar campanha"
                            disabled={busy}
                            onClick={() =>
                              void runAction(
                                campaign,
                                () => marketingIntelligentService.duplicateCampaign(campaign.id),
                                "Campanha duplicada como rascunho.",
                              )
                            }
                          >
                            <Copy />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Pagination
              pagination={pagination}
              onPageChange={setPage}
              disabled={loading}
              itemLabel="campanhas"
            />
          </>
        )}
      </Card>

      <CampaignFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingCampaign(null);
        }}
        campaign={editingCampaign}
        instances={instances}
        onSaved={() => {
          setPage(1);
          void load();
        }}
      />

      <TemplateManagerDialog
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        templates={templates}
        onChanged={loadAuxiliary}
      />
    </PageContainer>
  );
}
