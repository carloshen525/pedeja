"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import {
  Activity,
  BarChart3,
  CircleAlert,
  CircleCheck,
  Clock,
  Cookie,
  Globe,
  Loader2,
  Megaphone,
  RefreshCw,
  Save,
  ShieldCheck,
  Target,
  TrendingUp,
  Wand2,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { marketingService } from "@/services/menu.service";
import type {
  MarketingCheckStatus,
  MarketingConfigDTO,
  MarketingIntegrationCheck,
  MarketingTestResultDTO,
  UpdateMarketingConfigInput,
} from "@/types/marketing";

const STATUS_STYLES: Record<
  MarketingCheckStatus,
  { label: string; className: string }
> = {
  active: {
    label: "Ativo",
    className:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  configured: {
    label: "Configurado",
    className:
      "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
  },
  not_configured: {
    label: "NÃ£o configurado",
    className:
      "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  },
  invalid: {
    label: "InvÃ¡lido",
    className:
      "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
  },
  disabled: {
    label: "Desativado",
    className:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  },
};

function statusOf(enabled: boolean, value: string | null): MarketingCheckStatus {
  if (!value) return "not_configured";
  return enabled ? "active" : "disabled";
}

export function MarketingView() {
  const [config, setConfig] = useState<MarketingConfigDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<MarketingTestResultDTO | null>(null);

  const [metaPixelEnabled, setMetaPixelEnabled] = useState(false);
  const [metaPixelId, setMetaPixelId] = useState("");
  const [metaCapiEnabled, setMetaCapiEnabled] = useState(false);
  const [capiTokenInput, setCapiTokenInput] = useState("");
  const [clearCapiToken, setClearCapiToken] = useState(false);
  const [gtmId, setGtmId] = useState("");
  const [ga4MeasurementId, setGa4MeasurementId] = useState("");
  const [googleAdsId, setGoogleAdsId] = useState("");
  const [clarityProjectId, setClarityProjectId] = useState("");
  const [tiktokPixelId, setTiktokPixelId] = useState("");
  const [linkedinPartnerId, setLinkedinPartnerId] = useState("");
  const [requireConsent, setRequireConsent] = useState(true);

  const applyConfig = useCallback((fresh: MarketingConfigDTO) => {
    setConfig(fresh);
    setMetaPixelEnabled(fresh.metaPixelEnabled);
    setMetaPixelId(fresh.metaPixelId ?? "");
    setMetaCapiEnabled(fresh.metaCapiEnabled);
    setCapiTokenInput("");
    setClearCapiToken(false);
    setGtmId(fresh.gtmId ?? "");
    setGa4MeasurementId(fresh.ga4MeasurementId ?? "");
    setGoogleAdsId(fresh.googleAdsId ?? "");
    setClarityProjectId(fresh.clarityProjectId ?? "");
    setTiktokPixelId(fresh.tiktokPixelId ?? "");
    setLinkedinPartnerId(fresh.linkedinPartnerId ?? "");
    setRequireConsent(fresh.requireConsent);
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      applyConfig(await marketingService.getConfig());
    } catch (requestError) {
      setLoadError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "NÃ£o foi possÃ­vel carregar as configuraÃ§Ãµes de marketing.",
      );
    } finally {
      setLoading(false);
    }
  }, [applyConfig]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  function buildPayload(): UpdateMarketingConfigInput {
    const payload: UpdateMarketingConfigInput = {
      metaPixelEnabled,
      metaPixelId: metaPixelId.replace(/\D/g, "") || null,
      metaCapiEnabled,
      clearCapiToken,
      gtmId: gtmId.trim().toUpperCase() || null,
      ga4MeasurementId: ga4MeasurementId.trim().toUpperCase() || null,
      googleAdsId: googleAdsId.trim().toUpperCase() || null,
      clarityProjectId: clarityProjectId.trim().toLowerCase() || null,
      tiktokPixelId: tiktokPixelId.trim().toUpperCase() || null,
      linkedinPartnerId: linkedinPartnerId.trim() || null,
      requireConsent,
    };
    if (capiTokenInput.trim().length > 0) {
      payload.metaCapiAccessToken = capiTokenInput.trim();
      payload.clearCapiToken = false;
    }
    return payload;
  }

  async function persistConfig(showToast: boolean): Promise<MarketingConfigDTO | null> {
    setFormError(null);
    setSaving(true);
    try {
      const saved = await marketingService.updateConfig(buildPayload());
      applyConfig(saved);
      setTestResult(null);
      if (showToast) toast.success("ConfiguraÃ§Ãµes de marketing salvas.");
      return saved;
    } catch (requestError) {
      const message =
        requestError instanceof ApiClientError
          ? requestError.message
          : "NÃ£o foi possÃ­vel salvar as configuraÃ§Ãµes de marketing.";
      setFormError(message);
      if (!showToast) toast.error(message);
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    await persistConfig(true);
  }

  async function handleTest() {
    if (saving || testing) return;
    setTesting(true);
    try {
      const saved = await persistConfig(false);
      if (!saved) return;
      const response = await marketingService.testIntegration();
      setTestResult(response.result);
      setConfig(response.config);
      toast.success("Teste de integraÃ§Ã£o concluÃ­do.");
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "NÃ£o foi possÃ­vel testar a integraÃ§Ã£o.",
      );
    } finally {
      setTesting(false);
    }
  }

  if (loading && !config) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-72" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="mt-6 h-[520px] rounded-2xl" />
      </PageContainer>
    );
  }

  if (loadError || !config) {
    return (
      <PageContainer>
        <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <Megaphone className="h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 text-xl font-bold">NÃ£o foi possÃ­vel carregar o marketing</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {loadError ?? "Tente novamente em instantes."}
          </p>
          <Button type="button" variant="outline" className="mt-5" onClick={() => void loadConfig()}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      </PageContainer>
    );
  }

  const summary = [
    {
      key: "pixel",
      label: "Meta Pixel",
      icon: Activity,
      status: statusOf(
        config.metaPixelEnabled && Boolean(config.metaPixelId),
        config.metaPixelId,
      ),
      helper: config.metaPixelId
        ? `ID ${config.metaPixelId}`
        : "Nenhum Pixel configurado",
    },
    {
      key: "capi",
      label: "Meta CAPI",
      icon: TrendingUp,
      status: statusOf(
        config.metaCapiEnabled && config.capiTokenSet && Boolean(config.metaPixelId),
        config.metaPixelId,
      ),
      helper: config.capiTokenSet
        ? "Access Token salvo"
        : "Token nÃ£o configurado",
    },
    {
      key: "gtm",
      label: "Google Tag Manager",
      icon: Globe,
      status: statusOf(Boolean(config.gtmId), config.gtmId),
      helper: config.gtmId ?? "GTM nÃ£o configurado",
    },
    {
      key: "ga4",
      label: "Google Analytics 4",
      icon: BarChart3,
      status: statusOf(Boolean(config.ga4MeasurementId), config.ga4MeasurementId),
      helper: config.ga4MeasurementId ?? "GA4 nÃ£o configurado",
    },
    {
      key: "clarity",
      label: "Microsoft Clarity",
      icon: Target,
      status: statusOf(Boolean(config.clarityProjectId), config.clarityProjectId),
      helper: config.clarityProjectId ?? "Clarity nÃ£o configurado",
    },
  ];

  function renderCheckBadge(status: MarketingCheckStatus) {
    const style = STATUS_STYLES[status];
    return (
      <Badge variant="outline" className={cn("whitespace-nowrap", style.className)}>
        {style.label}
      </Badge>
    );
  }

  return (
    <PageContainer>
      <MarketingTabs />
      <PageHeader
        title="Marketing e Analytics"
        description="Configure Pixel da Meta, CAPI, Google Tag Manager, GA4, Clarity e consentimento LGPD do seu cardÃ¡pio digital."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void handleTest()}
              disabled={saving || testing}
            >
              {testing ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Wand2 />
              )}
              {testing ? "Testando..." : "Testar integraÃ§Ã£o"}
            </Button>
            <Button type="submit" form="marketing-form" size="lg" disabled={saving || testing}>
              {saving ? (
                <>
                  <Loader2 className="animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save />
                  Salvar alteraÃ§Ãµes
                </>
              )}
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {summary.map((item) => (
          <Card key={item.key} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <item.icon className="h-4 w-4" />
              </span>
              {renderCheckBadge(item.status)}
            </div>
            <p className="mt-3 text-sm font-semibold">{item.label}</p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {item.helper}
            </p>
          </Card>
        ))}
      </div>

      <Card className="mb-6 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold">Ãšltima validaÃ§Ã£o</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {config.lastValidatedAt
                  ? formatDateTime(config.lastValidatedAt)
                  : "Ainda nÃ£o validado. Clique em Testar integraÃ§Ã£o para validar os formatos e registrar."}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="h-8 shrink-0 gap-1.5 self-start px-3 sm:self-auto">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            Scripts isolados por empresa
          </Badge>
        </div>
      </Card>

      {testResult && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CircleCheck className="h-4 w-4 text-emerald-500" />
              Resultado do teste de integraÃ§Ã£o
            </CardTitle>
            <CardDescription>
              Validado em {formatDateTime(testResult.testedAt)}. As verificaÃ§Ãµes
              checam formato dos identificadores e presenÃ§a de token.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 md:grid-cols-2">
              {testResult.checks.map((check: MarketingIntegrationCheck) => (
                <div
                  key={check.key}
                  className="flex items-start justify-between gap-3 rounded-xl border bg-background px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{check.label}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {check.message}
                    </p>
                  </div>
                  {renderCheckBadge(check.status)}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <form id="marketing-form" onSubmit={handleSubmit} noValidate className="space-y-6">
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive animate-fade-in"
          >
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                Meta Pixel e Conversions API
              </CardTitle>
              <CardDescription>
                O Pixel e a CAPI sÃ£o carregados exclusivamente no cardÃ¡pio digital
                desta empresa, usando as credenciais configuradas abaixo.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-3.5 py-3">
                <div>
                  <Label htmlFor="meta-pixel-enabled" className="cursor-pointer">
                    Ativar Pixel da Meta
                  </Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Carrega o Pixel oficial somente no seu cardÃ¡pio digital.
                  </p>
                </div>
                <Switch
                  id="meta-pixel-enabled"
                  checked={metaPixelEnabled}
                  onCheckedChange={setMetaPixelEnabled}
                  disabled={saving}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="meta-pixel-id">Pixel ID</Label>
                <Input
                  id="meta-pixel-id"
                  value={metaPixelId}
                  onChange={(event) =>
                    setMetaPixelId(event.target.value.replace(/\D/g, ""))
                  }
                  placeholder="Ex: 1234567890123456"
                  inputMode="numeric"
                  maxLength={20}
                  disabled={saving}
                />
              </div>

              <div className="space-y-4 rounded-xl border bg-muted/25 p-3.5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <Label htmlFor="meta-capi-enabled" className="cursor-pointer">
                      Ativar Meta Conversions API (CAPI)
                    </Label>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Envia os mesmos eventos pelo servidor, com deduplicaÃ§Ã£o por
                      event_id.
                    </p>
                  </div>
                  <Switch
                    id="meta-capi-enabled"
                    checked={metaCapiEnabled}
                    onCheckedChange={setMetaCapiEnabled}
                    disabled={saving}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="meta-capi-token">Access Token da CAPI</Label>
                    {config.capiTokenSet && !clearCapiToken && (
                      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                        Token salvo
                      </Badge>
                    )}
                  </div>
                  <Input
                    id="meta-capi-token"
                    type="password"
                    value={capiTokenInput}
                    onChange={(event) => {
                      setCapiTokenInput(event.target.value);
                      if (event.target.value.trim()) setClearCapiToken(false);
                    }}
                    placeholder={
                      config.capiTokenSet && !clearCapiToken
                        ? "Deixe em branco para manter o token atual"
                        : "Cole aqui o Access Token da Conversions API"
                    }
                    autoComplete="new-password"
                    disabled={saving || clearCapiToken}
                  />
                  {config.capiTokenSet && (
                    <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={clearCapiToken}
                        onChange={(event) => {
                          setClearCapiToken(event.target.checked);
                          if (event.target.checked) setCapiTokenInput("");
                        }}
                        disabled={saving}
                        className="h-3.5 w-3.5 accent-[hsl(var(--primary))]"
                      />
                      Remover token salvo
                    </label>
                  )}
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    O token fica armazenado apenas no servidor e nunca Ã© enviado ao
                    navegador dos visitantes.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                Google e Microsoft
              </CardTitle>
              <CardDescription>
                IDs carregados automaticamente no cardÃ¡pio quando preenchidos.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="marketing-gtm">Google Tag Manager (GTM ID)</Label>
                <Input
                  id="marketing-gtm"
                  value={gtmId}
                  onChange={(event) => setGtmId(event.target.value.toUpperCase())}
                  placeholder="GTM-XXXXXXX"
                  maxLength={40}
                  disabled={saving}
                  className="font-mono uppercase"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="marketing-ga4">Google Analytics 4 (Measurement ID)</Label>
                <Input
                  id="marketing-ga4"
                  value={ga4MeasurementId}
                  onChange={(event) =>
                    setGa4MeasurementId(event.target.value.toUpperCase())
                  }
                  placeholder="G-XXXXXXXXXX"
                  maxLength={40}
                  disabled={saving}
                  className="font-mono uppercase"
                />
                <p className="text-[11px] text-muted-foreground">
                  Registra page_view, view_item, search, contact, generate_lead e
                  user_engagement (tempo de permanÃªncia).
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="marketing-ads">Google Ads (ID)</Label>
                <Input
                  id="marketing-ads"
                  value={googleAdsId}
                  onChange={(event) => setGoogleAdsId(event.target.value.toUpperCase())}
                  placeholder="AW-XXXXXXXXX"
                  maxLength={40}
                  disabled={saving}
                  className="font-mono uppercase"
                />
                <p className="text-[11px] text-muted-foreground">
                  Estrutura de conversÃµes preparada para uso futuro.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="marketing-clarity">Microsoft Clarity (Project ID)</Label>
                <Input
                  id="marketing-clarity"
                  value={clarityProjectId}
                  onChange={(event) =>
                    setClarityProjectId(event.target.value.toLowerCase())
                  }
                  placeholder="Ex: abcdefghij"
                  maxLength={40}
                  disabled={saving}
                  className="font-mono"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-primary" />
                Outras integraÃ§Ãµes (preparadas)
              </CardTitle>
              <CardDescription>
                Estrutura modular pronta para novas plataformas. Estes IDs ficam
                salvos por empresa para uso futuro.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="marketing-tiktok">TikTok Pixel ID</Label>
                <Input
                  id="marketing-tiktok"
                  value={tiktokPixelId}
                  onChange={(event) =>
                    setTiktokPixelId(event.target.value.toUpperCase())
                  }
                  placeholder="Ex: C4A5B6..."
                  maxLength={40}
                  disabled={saving}
                  className="font-mono uppercase"
                />
                <p className="text-[11px] text-muted-foreground">
                  Salvo para carregamento em versÃ£o futura.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="marketing-linkedin">LinkedIn Partner ID</Label>
                <Input
                  id="marketing-linkedin"
                  value={linkedinPartnerId}
                  onChange={(event) =>
                    setLinkedinPartnerId(event.target.value.replace(/\D/g, ""))
                  }
                  placeholder="Ex: 1234567"
                  inputMode="numeric"
                  maxLength={20}
                  disabled={saving}
                />
                <p className="text-[11px] text-muted-foreground">
                  Salvo para carregamento em versÃ£o futura.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cookie className="h-4 w-4 text-primary" />
                Consentimento LGPD
              </CardTitle>
              <CardDescription>
                Escolha como os scripts de rastreamento devem ser carregados no
                cardÃ¡pio digital.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-3.5 py-3">
                <div>
                  <Label htmlFor="marketing-consent" className="cursor-pointer">
                    Solicitar consentimento antes do carregamento
                  </Label>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {requireConsent
                      ? "O visitante verÃ¡ um banner de cookies. Pixel, GTM, GA4, Clarity e CAPI sÃ³ sÃ£o ativados apÃ³s clicar em Aceitar."
                      : "As ferramentas de rastreamento carregam automaticamente ao abrir o cardÃ¡pio, sem banner."}
                  </p>
                </div>
                <Switch
                  id="marketing-consent"
                  checked={requireConsent}
                  onCheckedChange={setRequireConsent}
                  disabled={saving}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </PageContainer>
  );
}
