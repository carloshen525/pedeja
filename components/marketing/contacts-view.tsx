"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CircleAlert,
  Clock,
  Loader2,
  MessageCircle,
  RefreshCw,
  Search,
  ShoppingBag,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Pagination } from "@/components/admin/pagination";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { MarketingTabs } from "@/components/marketing/marketing-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
} from "@/lib/format";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import type {
  ContactDetailResponse,
  ContactsListResponse,
  ContactDTO,
} from "@/types/marketing-intelligent";

const SOURCE_OPTIONS = [
  { value: "all", label: "Toda a base" },
  { value: "whatsapp", label: "Contatos do WhatsApp" },
  { value: "saved", label: "Contatos salvos" },
  { value: "unsaved", label: "Contatos não salvos" },
  { value: "conversation", label: "Com conversa" },
  { value: "customers", label: "Clientes cadastrados" },
  { value: "orders", label: "Clientes com pedidos" },
];

function ContactTags({ contact }: { contact: ContactDTO }) {
  return (
    <div className="flex flex-wrap gap-1">
      {contact.fromWhatsApp && (
        <Badge variant="outline" className="text-[10px]">
          WhatsApp
        </Badge>
      )}
      {contact.isSaved && (
        <Badge variant="outline" className="text-[10px]">
          Salvo
        </Badge>
      )}
      {contact.hasConversation && (
        <Badge variant="outline" className="text-[10px]">
          Conversa
        </Badge>
      )}
      {contact.isCustomer && (
        <Badge
          variant="outline"
          className="border-sky-200 bg-sky-50 text-[10px] text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
        >
          Cliente
        </Badge>
      )}
      {contact.hasOrders && (
        <Badge
          variant="outline"
          className="border-emerald-200 bg-emerald-50 text-[10px] text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
        >
          Com pedidos
        </Badge>
      )}
      {contact.isGroup && (
        <Badge variant="outline" className="text-[10px]">
          Grupo
        </Badge>
      )}
    </div>
  );
}

export function ContactsView() {
  const [data, setData] = useState<ContactsListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [source, setSource] = useState("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 400);
  const [syncing, setSyncing] = useState(false);
  const [detail, setDetail] = useState<ContactDetailResponse | null>(null);
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(
        await marketingIntelligentService.listContacts({
          page,
          pageSize: 50,
          source,
          search: debouncedSearch.trim() || undefined,
        }),
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar a base de clientes.",
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, source]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [source, debouncedSearch]);

  async function handleSync() {
    if (syncing) return;
    setSyncing(true);
    try {
      const result = await marketingIntelligentService.syncContacts();
      const syncedInstances = result.instances.filter((item) => item.ok).length;
      const failedInstances = result.instances.filter((item) => !item.ok);
      toast.success(
        `Base atualizada: ${result.local.customersSynced} clientes cadastrados, ${result.local.contactsUpdated} contatos atualizados${syncedInstances > 0 ? ` e ${syncedInstances} instância(s) sincronizada(s)` : ""}.`,
      );
      if (failedInstances.length > 0) {
        toast.error(
          `Algumas instâncias falharam: ${failedInstances.map((item) => `${item.name} (${item.error})`).join("; ")}`,
        );
      }
      await load();
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível sincronizar a base.",
      );
    } finally {
      setSyncing(false);
    }
  }

  async function openDetail(contact: ContactDTO) {
    if (detailLoadingId) return;
    setDetailLoadingId(contact.id);
    try {
      setDetail(await marketingIntelligentService.getContact(contact.id));
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar o contato.",
      );
    } finally {
      setDetailLoadingId(null);
    }
  }

  const summary = data?.summary;

  return (
    <PageContainer>
      <MarketingTabs />
      <PageHeader
        title="Base de clientes"
        description="Contatos salvos e não salvos do WhatsApp, conversas, clientes cadastrados e quem já realizou pedidos — tudo isolado por empresa."
        actions={
          <Button type="button" size="lg" onClick={() => void handleSync()} disabled={syncing}>
            {syncing ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            {syncing ? "Sincronizando..." : "Sincronizar base"}
          </Button>
        }
      />

      {summary && (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {[
            { label: "Total de contatos", value: summary.total, icon: Users },
            { label: "Contatos salvos", value: summary.saved, icon: Users },
            { label: "Não salvos", value: summary.unsaved, icon: MessageCircle },
            { label: "Com conversa", value: summary.conversations, icon: MessageCircle },
            { label: "Clientes cadastrados", value: summary.customers, icon: ShoppingBag },
            { label: "Com pedidos", value: summary.withOrders, icon: ShoppingBag },
          ].map((item) => (
            <Card key={item.label} className="p-3.5">
              <div className="flex items-center gap-2 text-muted-foreground">
                <item.icon className="h-3.5 w-3.5" />
                <p className="text-[10px] font-bold uppercase tracking-wide">{item.label}</p>
              </div>
              <p className="mt-1.5 text-xl font-extrabold">{formatNumber(item.value)}</p>
            </Card>
          ))}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nome ou telefone..."
              className="pl-9"
              aria-label="Buscar contato"
            />
          </div>
          <div className="flex items-center gap-2">
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger className="w-[210px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SOURCE_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => void load()}
              title="Atualizar lista"
              aria-label="Atualizar lista"
            >
              <RefreshCw />
            </Button>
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
            <p className="text-sm font-semibold">Não foi possível carregar a base</p>
            <p className="max-w-md text-xs text-muted-foreground">{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>
              <RefreshCw />
              Tentar novamente
            </Button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
              <Users className="h-8 w-8" />
            </span>
            <h3 className="text-lg font-bold">Nenhum contato encontrado</h3>
            <p className="max-w-md text-sm text-muted-foreground">
              Conecte o WhatsApp em Configurações &gt; WhatsApp e clique em Sincronizar base para
              importar contatos, conversas, clientes cadastrados e pedidos.
            </p>
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">Cliente</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead className="text-right">Pedidos</TableHead>
                  <TableHead className="text-right">Total gasto</TableHead>
                  <TableHead>Último pedido</TableHead>
                  <TableHead className="min-w-[180px]">Última mensagem</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((contact) => (
                  <TableRow key={contact.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        {contact.profilePictureUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={contact.profilePictureUrl}
                            alt=""
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground">
                            {(contact.name ?? contact.pushName ?? contact.phone).slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold">
                            {contact.name || contact.pushName || "Sem nome"}
                          </p>
                          <p className="font-mono text-[10px] text-muted-foreground">
                            {contact.phone}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <ContactTags contact={contact} />
                    </TableCell>
                    <TableCell className="text-right text-xs font-semibold">
                      {formatNumber(contact.totalOrders)}
                    </TableCell>
                    <TableCell className="text-right text-xs font-semibold">
                      {formatCurrency(contact.totalSpent)}
                    </TableCell>
                    <TableCell className="text-[11px] text-muted-foreground">
                      {contact.lastOrderAt ? formatDate(contact.lastOrderAt) : "—"}
                    </TableCell>
                    <TableCell>
                      {contact.lastMessageAt ? (
                        <>
                          <p className="line-clamp-2 max-w-[220px] text-[11px] leading-snug">
                            {contact.lastMessageFromMe ? "Você: " : ""}
                            {contact.lastMessagePreview || "—"}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Clock className="h-2.5 w-2.5" />
                            {formatDateTime(contact.lastMessageAt)}
                          </p>
                        </>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={detailLoadingId === contact.id}
                        onClick={() => void openDetail(contact)}
                      >
                        {detailLoadingId === contact.id ? (
                          <Loader2 className="animate-spin" />
                        ) : null}
                        Detalhes
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination
              pagination={data.pagination}
              onPageChange={setPage}
              disabled={loading}
              itemLabel="contatos"
            />
          </>
        )}
      </Card>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-2xl">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {detail.contact.name || detail.contact.pushName || "Contato"}
                </DialogTitle>
                <DialogDescription>
                  {detail.contact.phone} · token de rastreamento{" "}
                  <code className="font-mono">{detail.contact.trackingToken}</code>
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5">
                <div className="flex flex-wrap gap-1.5">
                  <ContactTags contact={detail.contact} />
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      Pedidos
                    </p>
                    <p className="mt-1 text-base font-extrabold">
                      {formatNumber(detail.contact.totalOrders)}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      Total gasto
                    </p>
                    <p className="mt-1 text-base font-extrabold">
                      {formatCurrency(detail.contact.totalSpent)}
                    </p>
                  </div>
                  <div className="rounded-xl border p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                      Último pedido
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {detail.contact.lastOrderAt
                        ? formatDate(detail.contact.lastOrderAt)
                        : "—"}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Conversa recente ({detail.messages.length})
                  </p>
                  {detail.messages.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                      Nenhuma mensagem registrada.
                    </p>
                  ) : (
                    <div className="max-h-60 space-y-2 overflow-y-auto rounded-xl border p-3 scrollbar-thin">
                      {detail.messages.map((message) => (
                        <div
                          key={message.id}
                          className={
                            message.fromMe
                              ? "ml-auto max-w-[85%] rounded-xl bg-primary/10 p-2.5 text-xs"
                              : "mr-auto max-w-[85%] rounded-xl bg-muted p-2.5 text-xs"
                          }
                        >
                          <p className="whitespace-pre-wrap leading-relaxed">
                            {message.content || "—"}
                          </p>
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {message.fromMe ? "Enviada" : "Recebida"} · {formatDateTime(message.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Jornada em campanhas ({detail.events.length})
                  </p>
                  {detail.events.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-4 text-center text-xs text-muted-foreground">
                      Nenhum evento de campanha para este cliente.
                    </p>
                  ) : (
                    <div className="max-h-40 space-y-1.5 overflow-y-auto scrollbar-thin">
                      {detail.events.map((event) => (
                        <div
                          key={event.id}
                          className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="font-semibold">{event.type}</span>
                          <span className="truncate text-muted-foreground">
                            {event.campaignName ?? "—"} · {formatDateTime(event.occurredAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
