"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CircleAlert,
  Croissant,
  Info,
  Loader2,
  Palette,
  RefreshCw,
  Save,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { BrandingLogoField } from "@/components/admin/branding-logo-field";
import { PageContainer, PageHeader } from "@/components/layout/page";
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
import { Textarea } from "@/components/ui/textarea";
import { usePlatformBranding } from "@/hooks/use-platform-branding";
import { formatDateTime } from "@/lib/format";
import { ApiClientError } from "@/services/api-client";
import { adminService } from "@/services/admin.service";
import type { AdminSettingsDTO } from "@/types/admin";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function AdminSettingsView() {
  const { refreshBranding } = usePlatformBranding();
  const [settings, setSettings] = useState<AdminSettingsDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [platformName, setPlatformName] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#f97316");
  const [accentColor, setAccentColor] = useState("#f59e0b");
  const [generalInfo, setGeneralInfo] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [supportPhone, setSupportPhone] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [removeExistingLogo, setRemoveExistingLogo] = useState(false);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const applySettings = useCallback((fresh: AdminSettingsDTO) => {
    setSettings(fresh);
    setPlatformName(fresh.platformName);
    setPrimaryColor(fresh.primaryColor);
    setAccentColor(fresh.accentColor);
    setGeneralInfo(fresh.generalInfo ?? "");
    setSupportEmail(fresh.supportEmail ?? "");
    setSupportPhone(fresh.supportPhone ?? "");
    setLogoFile(null);
    setRemoveExistingLogo(false);
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      applySettings(await adminService.settings.get());
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar as configurações da plataforma.",
      );
    } finally {
      setLoading(false);
    }
  }, [applySettings]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    if (platformName.trim().length < 2) {
      setFormError("Informe o nome da plataforma.");
      return;
    }
    if (!HEX_COLOR.test(primaryColor)) {
      setFormError("Informe uma cor primária válida no formato #RRGGBB.");
      return;
    }
    if (!HEX_COLOR.test(accentColor)) {
      setFormError("Informe uma cor de destaque válida no formato #RRGGBB.");
      return;
    }
    if (
      supportEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail.trim())
    ) {
      setFormError("Informe um email de suporte válido ou deixe em branco.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const saved = await adminService.settings.update(
        {
          platformName: platformName.trim(),
          primaryColor: primaryColor.toLowerCase(),
          accentColor: accentColor.toLowerCase(),
          generalInfo: generalInfo.trim() || null,
          supportEmail: supportEmail.trim().toLowerCase() || null,
          supportPhone: supportPhone.trim() || null,
          removeLogo: !logoFile && removeExistingLogo,
        },
        { logoFile },
      );
      applySettings(saved);
      await refreshBranding();
      toast.success("Configurações da plataforma atualizadas.");
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar as configurações.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading && !settings) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <Skeleton className="h-[560px] rounded-2xl xl:col-span-2" />
          <Skeleton className="h-[320px] rounded-2xl" />
        </div>
      </PageContainer>
    );
  }

  if (error && !settings) {
    return (
      <PageContainer>
        <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <Settings className="h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 text-xl font-bold">Não foi possível carregar as configurações</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button type="button" variant="outline" className="mt-5" onClick={() => void loadSettings()}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      </PageContainer>
    );
  }

  if (!settings) return null;

  return (
    <PageContainer>
      <PageHeader
        title="Configurações da plataforma"
        description="Personalize o nome, o logo, as cores e as informações gerais exibidos em toda a plataforma."
      />

      <form onSubmit={handleSubmit} noValidate>
        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-primary" />
                Identidade e informações
              </CardTitle>
              <CardDescription>
                As alterações são aplicadas ao painel master, à tela de login e à
                área das empresas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm font-medium text-destructive animate-fade-in"
                >
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)] md:items-start">
                <BrandingLogoField
                  label="Logo da plataforma"
                  file={logoFile}
                  existingLogoUrl={settings.logoUrl}
                  removeExisting={removeExistingLogo}
                  disabled={saving}
                  onFileChange={(file) => {
                    setLogoFile(file);
                    if (file) setRemoveExistingLogo(false);
                  }}
                  onRestoreExisting={() => setLogoFile(null)}
                  onRemoveImage={() => {
                    setLogoFile(null);
                    setRemoveExistingLogo(Boolean(settings.logoUrl));
                  }}
                />

                <div className="min-w-0 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="settings-platform-name">Nome da plataforma</Label>
                    <Input
                      id="settings-platform-name"
                      value={platformName}
                      onChange={(event) => setPlatformName(event.target.value)}
                      placeholder="Ex: PedeJá"
                      maxLength={60}
                      disabled={saving}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Exibido na marca, nos títulos das páginas e nas telas de login.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="settings-primary-color">Cor primária</Label>
                      <div className="flex items-center gap-2">
                        <input
                          id="settings-primary-color"
                          type="color"
                          value={HEX_COLOR.test(primaryColor) ? primaryColor : "#f97316"}
                          onChange={(event) => setPrimaryColor(event.target.value)}
                          disabled={saving}
                          aria-label="Selecionar cor primária"
                          className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border bg-background p-1"
                        />
                        <Input
                          value={primaryColor}
                          onChange={(event) => setPrimaryColor(event.target.value)}
                          placeholder="#f97316"
                          maxLength={7}
                          disabled={saving}
                          className="font-mono uppercase"
                          aria-label="Código hexadecimal da cor primária"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="settings-accent-color">Cor de destaque</Label>
                      <div className="flex items-center gap-2">
                        <input
                          id="settings-accent-color"
                          type="color"
                          value={HEX_COLOR.test(accentColor) ? accentColor : "#f59e0b"}
                          onChange={(event) => setAccentColor(event.target.value)}
                          disabled={saving}
                          aria-label="Selecionar cor de destaque"
                          className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border bg-background p-1"
                        />
                        <Input
                          value={accentColor}
                          onChange={(event) => setAccentColor(event.target.value)}
                          placeholder="#f59e0b"
                          maxLength={7}
                          disabled={saving}
                          className="font-mono uppercase"
                          aria-label="Código hexadecimal da cor de destaque"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="settings-general-info">Informações gerais</Label>
                <Textarea
                  id="settings-general-info"
                  value={generalInfo}
                  onChange={(event) => setGeneralInfo(event.target.value)}
                  placeholder="Descrição ou informações gerais da plataforma..."
                  maxLength={600}
                  rows={4}
                  disabled={saving}
                  className="resize-none"
                />
                <p className="text-right text-[11px] text-muted-foreground">
                  {generalInfo.length}/600
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="settings-support-email">Email de suporte</Label>
                  <Input
                    id="settings-support-email"
                    type="email"
                    value={supportEmail}
                    onChange={(event) => setSupportEmail(event.target.value)}
                    placeholder="suporte@plataforma.com"
                    maxLength={120}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="settings-support-phone">Telefone de suporte</Label>
                  <Input
                    id="settings-support-phone"
                    value={supportPhone}
                    onChange={(event) => setSupportPhone(event.target.value)}
                    placeholder="(11) 99999-9999"
                    maxLength={30}
                    disabled={saving}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
                <p className="text-xs text-muted-foreground">
                  Última atualização: {formatDateTime(settings.updatedAt)}
                </p>
                <Button type="submit" size="lg" disabled={saving}>
                  {saving ? (
                    <>
                      <Loader2 className="animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <Save />
                      Salvar configurações
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Pré-visualização da marca</CardTitle>
                <CardDescription>
                  Veja como a identidade ficará antes de salvar.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border bg-muted/25 px-5 py-8">
                  <div
                    className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl text-white shadow-lg"
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${
                        HEX_COLOR.test(primaryColor) ? primaryColor : "#f97316"
                      }, ${HEX_COLOR.test(accentColor) ? accentColor : "#f59e0b"})`,
                    }}
                  >
                    {logoPreviewUrl ||
                    (settings.logoUrl && !removeExistingLogo) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={
                          logoPreviewUrl ??
                          (settings.logoUrl && !removeExistingLogo
                            ? settings.logoUrl
                            : "")
                        }
                        alt="Pré-visualização do logo"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Croissant className="h-7 w-7" />
                    )}
                  </div>
                  <div className="text-center">
                    <p className="text-xl font-bold tracking-tight">
                      {platformName || "PedeJá"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Comandas em tempo real
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <span
                      className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
                      style={{
                        backgroundColor: HEX_COLOR.test(primaryColor)
                          ? primaryColor
                          : "#f97316",
                      }}
                    >
                      Botão primário
                    </span>
                    <span
                      className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
                      style={{
                        borderColor: HEX_COLOR.test(accentColor)
                          ? accentColor
                          : "#f59e0b",
                        color: HEX_COLOR.test(accentColor)
                          ? accentColor
                          : "#f59e0b",
                      }}
                    >
                      Destaque
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Info className="h-4 w-4 text-primary" />
                  Como as alterações são aplicadas
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs leading-relaxed text-muted-foreground">
                <p>
                  O nome e o logo substituem a marca exibida no Painel Master, na
                  área das empresas e nas telas de login.
                </p>
                <p>
                  As cores atualizam os botões, links e destaques visuais da
                  interface automaticamente após salvar.
                </p>
                <p>
                  As informações de suporte ficam disponíveis como referência para
                  a equipe administrativa.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </PageContainer>
  );
}
