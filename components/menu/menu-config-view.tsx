"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Copy,
  Download,
  ExternalLink,
  Info,
  Link2,
  Loader2,
  Palette,
  Printer,
  QrCode,
  RefreshCw,
  Save,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import { BrandingLogoField } from "@/components/admin/branding-logo-field";
import { PageContainer, PageHeader } from "@/components/layout/page";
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
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/services/api-client";
import { menuService } from "@/services/menu.service";
import { cn } from "@/lib/utils";
import type {
  AdminMenuConfigResponse,
  MenuConfigCategoryDTO,
} from "@/types/menu";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function MenuConfigView() {
  const [data, setData] = useState<AdminMenuConfigResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [slug, setSlug] = useState("");
  const [active, setActive] = useState(true);
  const [description, setDescription] = useState("");
  const [openingHours, setOpeningHours] = useState("");
  const [address, setAddress] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [instagram, setInstagram] = useState("");
  const [facebook, setFacebook] = useState("");
  const [tiktok, setTiktok] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#f97316");
  const [secondaryColor, setSecondaryColor] = useState("#f59e0b");
  const [categoryOrder, setCategoryOrder] = useState<string[]>([]);

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [removeBanner, setRemoveBanner] = useState(false);
  const [removeFavicon, setRemoveFavicon] = useState(false);
  const [qrCacheKey, setQrCacheKey] = useState(() => Date.now());
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const applyResponse = useCallback((response: AdminMenuConfigResponse) => {
    setData(response);
    setSlug(response.config.slug);
    setActive(response.config.active);
    setDescription(response.config.description ?? "");
    setOpeningHours(response.config.openingHours ?? "");
    setAddress(response.config.address ?? "");
    setWhatsapp(response.config.whatsapp ?? "");
    setInstagram(response.config.socialLinks.instagram ?? "");
    setFacebook(response.config.socialLinks.facebook ?? "");
    setTiktok(response.config.socialLinks.tiktok ?? "");
    setPrimaryColor(response.config.primaryColor);
    setSecondaryColor(response.config.secondaryColor);
    setCategoryOrder(response.categories.map((category) => category.id));
    setLogoFile(null);
    setBannerFile(null);
    setFaviconFile(null);
    setRemoveLogo(false);
    setRemoveBanner(false);
    setRemoveFavicon(false);
    setQrCacheKey(Date.now());
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      applyResponse(await menuService.getConfig());
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar as configurações do cardápio.",
      );
    } finally {
      setLoading(false);
    }
  }, [applyResponse]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const orderedCategories = useMemo<MenuConfigCategoryDTO[]>(() => {
    if (!data) return [];
    const map = new Map(data.categories.map((category) => [category.id, category]));
    const ordered: MenuConfigCategoryDTO[] = [];
    for (const id of categoryOrder) {
      const category = map.get(id);
      if (category) {
        ordered.push(category);
        map.delete(id);
      }
    }
    return [...ordered, ...Array.from(map.values())];
  }, [categoryOrder, data]);

  function moveCategory(index: number, direction: -1 | 1) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= categoryOrder.length) return;
    setCategoryOrder((previous) => {
      const next = [...previous];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const normalizedSlug = slug.trim().toLowerCase();
    if (normalizedSlug.length < 3 || !SLUG_PATTERN.test(normalizedSlug)) {
      setFormError(
        "Slug inválido. Use letras minúsculas, números e hífens (mínimo 3 caracteres), sem acentos ou espaços.",
      );
      return;
    }
    if (!HEX_COLOR.test(primaryColor) || !HEX_COLOR.test(secondaryColor)) {
      setFormError("Informe cores válidas no formato #RRGGBB.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const response = await menuService.updateConfig({
        slug: normalizedSlug,
        active,
        description: description.trim() || null,
        openingHours: openingHours.trim() || null,
        address: address.trim() || null,
        whatsapp: whatsapp.trim() || null,
        socialLinks: {
          instagram: instagram.trim() || null,
          facebook: facebook.trim() || null,
          tiktok: tiktok.trim() || null,
        },
        primaryColor: primaryColor.toLowerCase(),
        secondaryColor: secondaryColor.toLowerCase(),
        categoryOrder,
        logoFile,
        bannerFile,
        faviconFile,
        removeLogo: !logoFile && removeLogo,
        removeBanner: !bannerFile && removeBanner,
        removeFavicon: !faviconFile && removeFavicon,
      });
      applyResponse(response);
      toast.success("Cardápio Digital atualizado com sucesso.");
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar o cardápio. Tente novamente.",
      );
    } finally {
      setSaving(false);
    }
  }

  const publicUrl = origin && data ? `${origin}${data.publicPath}` : data?.publicPath ?? "";

  async function handleCopyLink() {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast.success("Link do cardápio copiado.");
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }

  function handlePrintQr() {
    if (!data) return;
    const qrUrl = menuService.qrCodeUrl("png", qrCacheKey);
    const printWindow = window.open("", "_blank", "width=720,height=860");
    if (!printWindow) {
      toast.error("Permita pop-ups para imprimir o QR Code.");
      return;
    }
    const safeName = data.config.companyName.replace(/[<>&]/g, "");
    printWindow.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8" />
      <title>QR Code — ${safeName}</title>
      <style>
        body { font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; margin: 0; color: #18181b; text-align: center; }
        h1 { margin: 0 0 6px; font-size: 26px; }
        p { margin: 4px 0; color: #52525b; font-size: 14px; }
        img { width: 320px; height: 320px; margin: 22px 0; }
        .url { font-size: 12px; color: #71717a; word-break: break-all; max-width: 420px; }
      </style></head><body>
      <h1>${safeName}</h1>
      <p>Acesse nosso Cardápio Digital</p>
      <img src="${window.location.origin}${qrUrl}" alt="QR Code do cardápio" onload="setTimeout(function(){ window.focus(); window.print(); }, 150);" />
      <p class="url">${publicUrl}</p>
      </body></html>`);
    printWindow.document.close();
  }

  if (loading && !data) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <div className="mt-6 grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <Skeleton className="h-56 rounded-2xl" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </PageContainer>
    );
  }

  if (error || !data) {
    return (
      <PageContainer>
        <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <Store className="h-8 w-8 text-muted-foreground" />
          <h2 className="mt-4 text-xl font-bold">Não foi possível carregar o cardápio</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            {error ?? "Tente novamente em instantes."}
          </p>
          <Button type="button" variant="outline" className="mt-5" onClick={() => void loadConfig()}>
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Cardápio Digital"
        description="Configure o link público, a identidade visual, as informações da empresa e o QR Code do seu cardápio."
        actions={
          <>
            <Button asChild variant="outline" size="lg">
              <Link href={data.publicPath} target="_blank" rel="noopener noreferrer">
                <ExternalLink />
                Abrir cardápio
              </Link>
            </Button>
            <Button type="submit" form="menu-config-form" size="lg" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save />
                  Salvar alterações
                </>
              )}
            </Button>
          </>
        }
      />

      <form id="menu-config-form" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive animate-fade-in"
          >
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-primary" />
                  Publicação e link exclusivo
                </CardTitle>
                <CardDescription>
                  Cada empresa possui um endereço próprio no formato /cardapio/slug.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-4 py-3.5">
                  <div>
                    <Label htmlFor="menu-active" className="cursor-pointer">
                      Cardápio digital ativo
                    </Label>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Quando desativado, o link público exibe uma página de
                      cardápio indisponível.
                    </p>
                  </div>
                  <Switch
                    id="menu-active"
                    checked={active}
                    onCheckedChange={setActive}
                    disabled={saving}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="menu-slug">Slug do cardápio</Label>
                  <div className="flex items-center overflow-hidden rounded-xl border border-input bg-background shadow-sm focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-ring/25">
                    <span className="hidden shrink-0 border-r bg-muted/50 px-3 py-2.5 text-xs font-medium text-muted-foreground sm:inline">
                      /cardapio/
                    </span>
                    <input
                      id="menu-slug"
                      value={slug}
                      onChange={(event) =>
                        setSlug(
                          event.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]/g, "-")
                            .replace(/-{2,}/g, "-"),
                        )
                      }
                      placeholder="minha-empresa"
                      maxLength={60}
                      autoComplete="off"
                      spellCheck={false}
                      disabled={saving}
                      className="h-11 w-full bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground/70"
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Use letras minúsculas, números e hífens. O slug é único em toda
                    a plataforma; se já existir, escolha outro.
                  </p>
                </div>

                <div className="rounded-xl border bg-primary/[0.04] p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    Link público atual
                  </p>
                  <p className="mt-1 break-all text-sm font-semibold text-primary">
                    {publicUrl || "Salve o cardápio para gerar o link."}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyLink()}>
                      <Copy />
                      Copiar link
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <a href={data.publicPath} target="_blank" rel="noopener noreferrer">
                        <ExternalLink />
                        Visualizar
                      </a>
                    </Button>
                    <Badge
                      variant="outline"
                      className={cn(
                        "h-9 px-3",
                        active
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                          : "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
                      )}
                    >
                      {active ? "Publicado" : "Desativado"}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-primary" />
                  Identidade visual
                </CardTitle>
                <CardDescription>
                  Logo, banner, ícone e cores exibidos no cardápio digital.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-5 md:grid-cols-[240px_minmax(0,1fr)] md:items-start">
                  <BrandingLogoField
                    label="Logo do cardápio"
                    file={logoFile}
                    existingLogoUrl={data.config.logoUrl ?? data.companyLogoUrl}
                    removeExisting={removeLogo}
                    onFileChange={(file) => {
                      setLogoFile(file);
                      if (file) setRemoveLogo(false);
                    }}
                    onRestoreExisting={() => setLogoFile(null)}
                    onRemoveImage={() => {
                      setLogoFile(null);
                      setRemoveLogo(true);
                    }}
                    disabled={saving}
                  />
                  <div className="space-y-5">
                    <BrandingLogoField
                      label="Banner do cardápio"
                      variant="banner"
                      file={bannerFile}
                      existingLogoUrl={data.config.bannerUrl}
                      removeExisting={removeBanner}
                      onFileChange={(file) => {
                        setBannerFile(file);
                        if (file) setRemoveBanner(false);
                      }}
                      onRestoreExisting={() => setBannerFile(null)}
                      onRemoveImage={() => {
                        setBannerFile(null);
                        setRemoveBanner(true);
                      }}
                      disabled={saving}
                    />
                    <BrandingLogoField
                      label="Favicon (ícone da aba)"
                      file={faviconFile}
                      existingLogoUrl={data.config.faviconUrl}
                      removeExisting={removeFavicon}
                      onFileChange={(file) => {
                        setFaviconFile(file);
                        if (file) setRemoveFavicon(false);
                      }}
                      onRestoreExisting={() => setFaviconFile(null)}
                      onRemoveImage={() => {
                        setFaviconFile(null);
                        setRemoveFavicon(true);
                      }}
                      disabled={saving}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    {
                      id: "menu-primary-color",
                      label: "Cor principal",
                      value: primaryColor,
                      onChange: setPrimaryColor,
                      ariaHex: "Código hexadecimal da cor principal do cardápio",
                    },
                    {
                      id: "menu-secondary-color",
                      label: "Cor secundária",
                      value: secondaryColor,
                      onChange: setSecondaryColor,
                      ariaHex: "Código hexadecimal da cor secundária do cardápio",
                    },
                  ].map((color) => (
                    <div key={color.id} className="space-y-2">
                      <Label htmlFor={color.id}>{color.label}</Label>
                      <div className="flex items-center gap-2">
                        <input
                          id={color.id}
                          type="color"
                          value={HEX_COLOR.test(color.value) ? color.value : "#f97316"}
                          onChange={(event) => color.onChange(event.target.value)}
                          disabled={saving}
                          className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border bg-background p-1"
                        />
                        <Input
                          value={color.value}
                          onChange={(event) => color.onChange(event.target.value)}
                          maxLength={7}
                          disabled={saving}
                          aria-label={color.ariaHex}
                          className="font-mono uppercase"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Info className="h-4 w-4 text-primary" />
                  Informações da empresa
                </CardTitle>
                <CardDescription>
                  Dados exibidos no topo e no rodapé do cardápio digital.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="menu-description">Descrição</Label>
                  <Textarea
                    id="menu-description"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Conte em poucas palavras o que sua empresa oferece..."
                    maxLength={500}
                    rows={3}
                    disabled={saving}
                    className="resize-none"
                  />
                  <p className="text-right text-[11px] text-muted-foreground">
                    {description.length}/500
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="menu-hours">Horário de funcionamento</Label>
                  <Textarea
                    id="menu-hours"
                    value={openingHours}
                    onChange={(event) => setOpeningHours(event.target.value)}
                    placeholder={"Segunda a sexta: 08h às 20h\nSábado: 08h às 14h\nDomingo: fechado"}
                    maxLength={300}
                    rows={3}
                    disabled={saving}
                    className="resize-none"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="menu-address">Endereço</Label>
                    <Input
                      id="menu-address"
                      value={address}
                      onChange={(event) => setAddress(event.target.value)}
                      placeholder="Rua, número, bairro, cidade"
                      maxLength={200}
                      disabled={saving}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="menu-whatsapp">WhatsApp</Label>
                    <Input
                      id="menu-whatsapp"
                      value={whatsapp}
                      onChange={(event) => setWhatsapp(event.target.value)}
                      placeholder="Ex: 5511999999999 (DDI + DDD + número)"
                      inputMode="tel"
                      maxLength={20}
                      disabled={saving}
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Somente números, com DDI e DDD. Usado no botão de pedidos.
                    </p>
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border bg-muted/25 p-3.5">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Redes sociais (opcional)
                  </p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="menu-instagram">Instagram</Label>
                      <Input
                        id="menu-instagram"
                        value={instagram}
                        onChange={(event) => setInstagram(event.target.value)}
                        placeholder="instagram.com/suaempresa"
                        maxLength={300}
                        disabled={saving}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="menu-facebook">Facebook</Label>
                      <Input
                        id="menu-facebook"
                        value={facebook}
                        onChange={(event) => setFacebook(event.target.value)}
                        placeholder="facebook.com/suaempresa"
                        maxLength={300}
                        disabled={saving}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="menu-tiktok">TikTok</Label>
                      <Input
                        id="menu-tiktok"
                        value={tiktok}
                        onChange={(event) => setTiktok(event.target.value)}
                        placeholder="tiktok.com/@suaempresa"
                        maxLength={300}
                        disabled={saving}
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Ordem das categorias</CardTitle>
                <CardDescription>
                  Use as setas para definir a ordem em que as categorias aparecem no
                  cardápio. Os produtos continuam vindo do cadastro de produtos.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {orderedCategories.length === 0 ? (
                  <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                    Nenhuma categoria cadastrada. Cadastre categorias em Produtos.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {orderedCategories.map((category, index) => (
                      <div
                        key={category.id}
                        className="flex items-center gap-3 rounded-xl border bg-background px-3 py-2.5"
                      >
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-bold text-muted-foreground">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{category.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {category.productCount}{" "}
                            {category.productCount === 1 ? "produto" : "produtos"}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            disabled={index === 0 || saving}
                            onClick={() => moveCategory(index, -1)}
                            aria-label={`Mover categoria ${category.name} para cima`}
                          >
                            <ChevronUp />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            disabled={index === orderedCategories.length - 1 || saving}
                            onClick={() => moveCategory(index, 1)}
                            aria-label={`Mover categoria ${category.name} para baixo`}
                          >
                            <ChevronDown />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="xl:sticky xl:top-24">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <QrCode className="h-4 w-4 text-primary" />
                  QR Code exclusivo
                </CardTitle>
                <CardDescription>
                  Gerado automaticamente com o link público da sua empresa.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div
                  className="flex flex-col items-center justify-center rounded-2xl border bg-white p-4"
                  style={{ "--menu-primary": primaryColor } as CSSProperties}
                >
                  <div className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={menuService.qrCodeUrl("png", qrCacheKey)}
                      alt="QR Code do Cardápio Digital"
                      className="h-44 w-44 object-contain"
                    />
                  </div>
                  <p className="mt-3 text-center text-xs font-semibold text-zinc-700">
                    {data.config.companyName}
                  </p>
                  <p className="mt-1 break-all text-center text-[10px] text-zinc-400">
                    {publicUrl}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button asChild variant="outline" size="sm">
                    <a href={menuService.qrCodeUrl("png", qrCacheKey, true)}>
                      <Download />
                      Baixar PNG
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <a href={menuService.qrCodeUrl("svg", qrCacheKey, true)}>
                      <Download />
                      Baixar SVG
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="col-span-2"
                    onClick={handlePrintQr}
                  >
                    <Printer />
                    Imprimir QR Code
                  </Button>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  O QR Code aponta para o link salvo. Se alterar o slug, clique em
                  Salvar alterações para atualizar o código.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </form>
    </PageContainer>
  );
}
