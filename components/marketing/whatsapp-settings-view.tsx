"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  CircleAlert,
  Clock,
  Loader2,
  MessageCircle,
  Plus,
  Power,
  PowerOff,
  QrCode,
  RefreshCw,
  Save,
  Smartphone,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { MarketingTabs } from "@/components/marketing/marketing-tabs";
import { Badge } from "@/components/ui/badge";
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
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import { marketingService } from "@/services/menu.service";
import type { MarketingConfigDTO } from "@/types/marketing";
import type {
  CreateWhatsAppInstanceInput,
  WhatsAppInstanceDTO,
  WhatsAppInstanceStatusValue,
} from "@/types/marketing-intelligent";

const STATUS_META: Record<
  WhatsAppInstanceStatusValue,
  { label: string; dot: string; badge: string }
> = {
  CONNECTED: {
    label: "Conectado",
    dot: "🟢",
    badge:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  CONNECTING: {
    label: "Conectando",
    dot: "🟡",
    badge:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  },
  DISCONNECTED: {
    label: "Desconectado",
    dot: "🔴",
    badge:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
  },
  ERROR: {
    label: "Erro",
    dot: "🔴",
    badge:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
  },
};

export function WhatsAppSettingsView() {
  const [instances, setInstances] = useState<WhatsAppInstanceDTO[]>([]);
  const [config, setConfig] = useState<MarketingConfigDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [serverUrl, setServerUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [setDefault, setSetDefault] = useState(true);

  const [minIntervalDays, setMinIntervalDays] = useState("7");
  const [attributionWindowDays, setAttributionWindowDays] = useState("7");
  const [savingSettings, setSavingSettings] = useState(false);

  const refreshTimer = useRef<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, marketing] = await Promise.all([
        marketingIntelligentService.listInstances(),
        marketingService.getConfig(),
      ]);
      setInstances(list);
      setConfig(marketing);
      setMinIntervalDays(String(marketing.campaignMinIntervalDays));
      setAttributionWindowDays(String(marketing.attributionWindowDays));
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar as configurações do WhatsApp.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const replaceInstance = useCallback((fresh: WhatsAppInstanceDTO) => {
    setInstances((previous) =>
      previous.map((item) => (item.id === fresh.id ? fresh : item)),
    );
  }, []);

  useEffect(() => {
    const connecting = instances.filter((instance) => instance.status === "CONNECTING");
    if (connecting.length === 0) {
      if (refreshTimer.current) {
        window.clearInterval(refreshTimer.current);
        refreshTimer.current = null;
      }
      return;
    }
    if (refreshTimer.current) return;
    refreshTimer.current = window.setInterval(async () => {
      const current = await marketingIntelligentService.listInstances().catch(() => null);
      if (!current) return;
      const stillConnecting = current.filter((instance) => instance.status === "CONNECTING");
      const refreshed = await Promise.all(
        stillConnecting.map((instance) =>
          marketingIntelligentService.refreshInstanceStatus(instance.id).catch(() => instance),
        ),
      );
      const refreshedMap = new Map(refreshed.map((instance) => [instance.id, instance]));
      const next = current.map((instance) => refreshedMap.get(instance.id) ?? instance);
      setInstances(next);
      if (!next.some((instance) => instance.status === "CONNECTING")) {
        if (refreshTimer.current) {
          window.clearInterval(refreshTimer.current);
          refreshTimer.current = null;
        }
      }
    }, 5000);
    return () => {
      if (refreshTimer.current) {
        window.clearInterval(refreshTimer.current);
        refreshTimer.current = null;
      }
    };
  }, [instances]);

  async function runInstanceAction(
    instance: WhatsAppInstanceDTO,
    action: () => Promise<WhatsAppInstanceDTO | void>,
    successMessage: string,
  ) {
    if (busyId) return;
    setBusyId(instance.id);
    try {
      const updated = await action();
      if (updated) replaceInstance(updated);
      toast.success(successMessage);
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

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;
    setFormError(null);
    const payload: CreateWhatsAppInstanceInput = {
      name: name.trim(),
      setDefault,
    };
    if (serverUrl.trim()) payload.serverUrl = serverUrl.trim();
    if (apiKey.trim()) payload.apiKey = apiKey.trim();
    if (payload.name.length < 2) {
      setFormError("Informe um nome para a instância.");
      return;
    }
    setCreating(true);
    try {
      const created = await marketingIntelligentService.createInstance(payload);
      setInstances((previous) =>
        payload.setDefault
          ? [created, ...previous.map((item) => ({ ...item, isDefault: false }))]
          : [...previous, created],
      );
      toast.success("Instância criada. Escaneie o QR Code para conectar.");
      setCreateOpen(false);
      setName("");
      setServerUrl("");
      setApiKey("");
      setSetDefault(true);
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível criar a instância.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingSettings || !config) return;
    setSavingSettings(true);
    try {
      const saved = await marketingService.updateConfig({
        campaignMinIntervalDays: Number(minIntervalDays),
        attributionWindowDays: Number(attributionWindowDays),
      });
      setConfig(saved);
      toast.success("Configurações de frequência salvas.");
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar as configurações.",
      );
    } finally {
      setSavingSettings(false);
    }
  }

  if (loading && instances.length === 0) {
    return (
      <PageContainer>
        <MarketingTabs />
        <Skeleton className="h-10 w-72" />
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-56 rounded-2xl" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      </PageContainer>
    );
  }

  if (error) {
    return (
      <PageContainer>
        <MarketingTabs />
        <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <MessageCircle className="h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 text-xl font-bold">Não foi possível carregar o WhatsApp</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button type="button" variant="outline" className="mt-5" onClick={() => void load()}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <MarketingTabs />
      <PageHeader
        title="Configurações > WhatsApp"
        description="Conecte a conta do WhatsApp de cada empresa pela Evolution API, acompanhe o status em tempo real e controle a frequência das campanhas."
        actions={
          <Button type="button" size="lg" onClick={() => setCreateOpen(true)}>
            <Plus />
            Nova instância
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Instâncias
          </p>
          <p className="mt-1.5 text-2xl font-extrabold">{instances.length}</p>
          <p className="text-xs text-muted-foreground">
            {instances.filter((item) => item.isDefault).length > 0
              ? "Uma instância marcada como padrão"
              : "Defina uma instância padrão"}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Conectadas
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            🟢 {instances.filter((item) => item.status === "CONNECTED").length}
          </p>
          <p className="text-xs text-muted-foreground">Prontas para campanhas</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Necessitam atenção
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
            🟡 {instances.filter((item) => item.status === "CONNECTING").length}
            <span className="ml-2 text-red-600 dark:text-red-400">
              🔴{" "}
              {instances.filter(
                (item) => item.status === "DISCONNECTED" || item.status === "ERROR",
              ).length}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">Conectando / desconectadas</p>
        </Card>
      </div>

      <div className="mb-6 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-xs leading-relaxed text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
        <p className="font-bold">Como funciona a integração</p>
        <p className="mt-1">
          Cada empresa utiliza sua própria instância na Evolution API. O servidor pode ter
          uma URL/API Key padrão (<code className="font-mono">EVOLUTION_API_URL</code> e{" "}
          <code className="font-mono">EVOLUTION_API_KEY</code>) ou credenciais próprias por
          instância. O webhook de mensagens, entregas, leituras e conexão é registrado
          automaticamente. Cada instância recebe somente os próprios dados pelo{" "}
          <code className="font-mono">empresa_id</code>.
        </p>
      </div>

      {instances.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
              <Smartphone className="h-8 w-8" />
            </span>
            <h3 className="text-lg font-bold">Nenhuma instância configurada</h3>
            <p className="max-w-md text-sm text-muted-foreground">
              Crie a primeira instância para gerar o QR Code e conectar o WhatsApp do
              estabelecimento.
            </p>
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus />
              Criar instância
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {instances.map((instance) => {
            const meta = STATUS_META[instance.status];
            const busy = busyId === instance.id;
            return (
              <Card key={instance.id} className="overflow-hidden">
                <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                  <div className="min-w-0">
                    <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                      <span className="truncate">{instance.name}</span>
                      {instance.isDefault && (
                        <Badge variant="outline" className="gap-1">
                          <Star className="h-3 w-3 text-amber-500" />
                          Padrão
                        </Badge>
                      )}
                    </CardTitle>
                    <CardDescription className="mt-1 font-mono text-[11px]">
                      {instance.instanceName}
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className={cn("shrink-0 whitespace-nowrap", meta.badge)}>
                    {meta.dot} {meta.label}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  {instance.qrCode && instance.status !== "CONNECTED" && (
                    <div className="flex flex-col items-center gap-2 rounded-2xl border bg-muted/30 p-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={instance.qrCode}
                        alt="QR Code para conectar o WhatsApp"
                        className="h-56 w-56 rounded-xl bg-white p-2 shadow-sm"
                      />
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <QrCode className="h-3.5 w-3.5" />
                        Abra o WhatsApp &gt; Dispositivos conectados &gt; Conectar dispositivo
                      </p>
                    </div>
                  )}

                  <div className="grid gap-2 text-xs sm:grid-cols-2">
                    <div className="rounded-xl border px-3 py-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                        Telefone conectado
                      </p>
                      <p className="mt-0.5 font-semibold">
                        {instance.phoneNumber || "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border px-3 py-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                        Última sincronização
                      </p>
                      <p className="mt-0.5 font-semibold">
                        {instance.lastSyncAt ? formatDateTime(instance.lastSyncAt) : "Nunca"}
                      </p>
                    </div>
                    <div className="rounded-xl border px-3 py-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                        Última conexão
                      </p>
                      <p className="mt-0.5 font-semibold">
                        {instance.lastConnectedAt
                          ? formatDateTime(instance.lastConnectedAt)
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border px-3 py-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                        Credenciais
                      </p>
                      <p className="mt-0.5 font-semibold">
                        {instance.serverUrlConfigured && instance.apiKeySet
                          ? "URL e API Key configuradas"
                          : "Usando configuração do servidor"}
                      </p>
                    </div>
                  </div>

                  {instance.lastError && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                      <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="break-words">{instance.lastError}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {instance.status === "CONNECTED" ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runInstanceAction(
                              instance,
                              () => marketingIntelligentService.disconnectInstance(instance.id),
                              "WhatsApp desconectado.",
                            )
                          }
                        >
                          {busy ? <Loader2 className="animate-spin" /> : <PowerOff />}
                          Desconectar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runInstanceAction(
                              instance,
                              () => marketingIntelligentService.reconnectInstance(instance.id),
                              "Reconectando instância...",
                            )
                          }
                        >
                          {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                          Reconectar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runInstanceAction(
                              instance,
                              async () => {
                                const result = await marketingIntelligentService.syncInstance(
                                  instance.id,
                                );
                                toast.success(
                                  `Sincronizado: ${result.summary.contactsSynced} contatos, ${result.summary.chatsSynced} conversas e ${result.summary.messagesSynced} mensagens.`,
                                );
                                return undefined;
                              },
                              "Sincronização concluída.",
                            )
                          }
                        >
                          {busy ? <Loader2 className="animate-spin" /> : <Clock />}
                          Sincronizar
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runInstanceAction(
                              instance,
                              () => marketingIntelligentService.connectInstance(instance.id),
                              instance.status === "CONNECTING"
                                ? "Status do QR Code atualizado."
                                : "Gerando QR Code de conexão...",
                            )
                          }
                        >
                          {busy ? <Loader2 className="animate-spin" /> : <Power />}
                          {instance.status === "CONNECTING" ? "Atualizar QR Code" : "Conectar"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runInstanceAction(
                              instance,
                              () => marketingIntelligentService.reconnectInstance(instance.id),
                              "Gerando novo QR Code...",
                            )
                          }
                        >
                          {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />}
                          Reconectar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void runInstanceAction(
                              instance,
                              () =>
                                marketingIntelligentService.refreshInstanceStatus(instance.id),
                              "Status atualizado.",
                            )
                          }
                        >
                          <RefreshCw />
                          Status
                        </Button>
                      </>
                    )}
                    {!instance.isDefault && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          void runInstanceAction(
                            instance,
                            () =>
                              marketingIntelligentService.updateInstance(instance.id, {
                                isDefault: true,
                              }),
                            "Instância padrão atualizada.",
                          )
                        }
                      >
                        <Star />
                        Tornar padrão
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={busy}
                      onClick={() => {
                        if (
                          !window.confirm(
                            `Excluir a instância "${instance.name}"? O histórico de mensagens é preservado.`,
                          )
                        ) {
                          return;
                        }
                        void runInstanceAction(
                          instance,
                          async () => {
                            await marketingIntelligentService.deleteInstance(instance.id);
                            setInstances((previous) =>
                              previous.filter((item) => item.id !== instance.id),
                            );
                          },
                          "Instância excluída.",
                        );
                      }}
                    >
                      {busy ? <Loader2 className="animate-spin" /> : <Trash2 />}
                      Excluir
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="text-base">Controle de frequência das campanhas</CardTitle>
          <CardDescription>
            Evite spam: o sistema respeita o intervalo mínimo entre campanhas para o mesmo
            cliente e a janela de atribuição de pedidos.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="whatsapp-min-interval">Intervalo mínimo entre campanhas</Label>
              <Select value={minIntervalDays} onValueChange={setMinIntervalDays}>
                <SelectTrigger id="whatsapp-min-interval">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Sem intervalo mínimo</SelectItem>
                  <SelectItem value="7">7 dias</SelectItem>
                  <SelectItem value="15">15 dias</SelectItem>
                  <SelectItem value="30">30 dias</SelectItem>
                  <SelectItem value="60">60 dias</SelectItem>
                  <SelectItem value="90">90 dias</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                Clientes contatados recentemente são ignorados automaticamente nas novas
                campanhas.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsapp-attribution-window">Janela de atribuição (dias)</Label>
              <Input
                id="whatsapp-attribution-window"
                type="number"
                min={1}
                max={365}
                value={attributionWindowDays}
                onChange={(event) => setAttributionWindowDays(event.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Período após um clique/resposta para atribuir automaticamente um pedido
                fechado à campanha responsável.
              </p>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={savingSettings || !config}>
                {savingSettings ? <Loader2 className="animate-spin" /> : <Save />}
                Salvar configurações
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Nova instância do WhatsApp</DialogTitle>
            <DialogDescription>
              A instância será criada na Evolution API e o webhook será configurado
              automaticamente para esta empresa.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive">
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="instance-name">Nome da instância</Label>
              <Input
                id="instance-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex: WhatsApp Loja Centro"
                maxLength={80}
                disabled={creating}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="instance-server-url">
                URL da Evolution API (opcional)
              </Label>
              <Input
                id="instance-server-url"
                value={serverUrl}
                onChange={(event) => setServerUrl(event.target.value)}
                placeholder="https://evolution.seudominio.com"
                disabled={creating}
              />
              <p className="text-[11px] text-muted-foreground">
                Deixe em branco para usar EVOLUTION_API_URL do servidor.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="instance-api-key">API Key da Evolution (opcional)</Label>
              <Input
                id="instance-api-key"
                type="password"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                placeholder="Deixe em branco para usar EVOLUTION_API_KEY"
                autoComplete="new-password"
                disabled={creating}
              />
              <p className="text-[11px] text-muted-foreground">
                A chave é armazenada criptografada e nunca é retornada ao navegador.
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-3.5 py-3">
              <div>
                <Label htmlFor="instance-default" className="cursor-pointer">
                  Definir como instância padrão
                </Label>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Usada automaticamente nas campanhas sem instância específica.
                </p>
              </div>
              <Switch
                id="instance-default"
                checked={setDefault}
                onCheckedChange={setSetDefault}
                disabled={creating}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={creating}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? <Loader2 className="animate-spin" /> : <Plus />}
                {creating ? "Criando..." : "Criar e gerar QR Code"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
