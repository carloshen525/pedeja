"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  CalendarClock,
  CircleAlert,
  Eye,
  FileText,
  Loader2,
  MessageSquareText,
  Save,
  Settings2,
  Users,
  Variable,
} from "lucide-react";
import { toast } from "sonner";
import { TemplateManagerDialog } from "@/components/marketing/template-manager-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/services/api-client";
import { marketingIntelligentService } from "@/services/marketing-intelligent.service";
import {
  CAMPAIGN_SEGMENTS,
  CAMPAIGN_SEGMENT_LABELS,
  CAMPAIGN_VARIABLES,
  type CampaignDTO,
  type CampaignInput,
  type CampaignSegmentValue,
  type CampaignTemplateDTO,
  type WhatsAppInstanceDTO,
} from "@/types/marketing-intelligent";

const WEEKDAYS = [
  { value: 0, label: "Dom" },
  { value: 1, label: "Seg" },
  { value: 2, label: "Ter" },
  { value: 3, label: "Qua" },
  { value: 4, label: "Qui" },
  { value: 5, label: "Sex" },
  { value: 6, label: "Sáb" },
];

interface CampaignFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaign?: CampaignDTO | null;
  instances: WhatsAppInstanceDTO[];
  onSaved: (campaign: CampaignDTO) => void;
}

export function CampaignFormDialog({
  open,
  onOpenChange,
  campaign = null,
  instances,
  onSaved,
}: CampaignFormDialogProps) {
  const editing = Boolean(campaign);
  const [templates, setTemplates] = useState<CampaignTemplateDTO[]>([]);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [templateId, setTemplateId] = useState("__none__");
  const [segment, setSegment] = useState<CampaignSegmentValue>("ALL");
  const [inactiveDays, setInactiveDays] = useState("30");
  const [minOrders, setMinOrders] = useState("3");
  const [minSpent, setMinSpent] = useState("300");
  const [newDays, setNewDays] = useState("30");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("18:00");
  const [weekdays, setWeekdays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [dailyLimit, setDailyLimit] = useState("200");
  const [intervalMinSeconds, setIntervalMinSeconds] = useState("30");
  const [intervalMaxSeconds, setIntervalMaxSeconds] = useState("90");
  const [minIntervalMode, setMinIntervalMode] = useState("auto");
  const [instanceId, setInstanceId] = useState("__auto__");
  const [trackingCode, setTrackingCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const loadTemplates = useCallback(async () => {
    try {
      setTemplates(await marketingIntelligentService.listTemplates());
    } catch {
      setTemplates([]);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setError(null);
    void loadTemplates();
    setName(campaign?.name ?? "");
    setDescription(campaign?.description ?? "");
    setMessageBody(campaign?.messageBody ?? "");
    setTemplateId(campaign?.templateId ?? "__none__");
    setSegment(campaign?.segment ?? "ALL");
    const rules = campaign?.segmentRules ?? {};
    setInactiveDays(String(campaign?.inactiveDays ?? 30));
    setMinOrders(String(rules.minOrders ?? 3));
    setMinSpent(String(rules.minSpent ?? 300));
    setNewDays(String(rules.newDays ?? 30));
    setStartDate(campaign?.startDate ?? "");
    setEndDate(campaign?.endDate ?? "");
    setStartTime(campaign?.startTime ?? "09:00");
    setEndTime(campaign?.endTime ?? "18:00");
    setWeekdays(campaign?.weekdays?.length ? campaign.weekdays : [0, 1, 2, 3, 4, 5, 6]);
    setDailyLimit(String(campaign?.dailyLimit ?? 200));
    setIntervalMinSeconds(String(campaign?.intervalMinSeconds ?? 30));
    setIntervalMaxSeconds(String(campaign?.intervalMaxSeconds ?? 90));
    setMinIntervalMode(
      campaign?.minIntervalDays === null || campaign?.minIntervalDays === undefined
        ? "auto"
        : String(campaign.minIntervalDays),
    );
    setInstanceId(campaign?.instanceId ?? "__auto__");
    setTrackingCode(campaign?.trackingCode ?? "");
  }, [campaign, loadTemplates, open]);

  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === templateId) ?? null,
    [templateId, templates],
  );

  function toggleWeekday(day: number) {
    setWeekdays((previous) =>
      previous.includes(day)
        ? previous.filter((item) => item !== day)
        : [...previous, day].sort(),
    );
  }

  function insertVariable(variable: string) {
    const element = textareaRef.current;
    const start = element?.selectionStart ?? messageBody.length;
    const end = element?.selectionEnd ?? start;
    const next = `${messageBody.slice(0, start)}${variable}${messageBody.slice(end)}`;
    setMessageBody(next);
    window.requestAnimationFrame(() => {
      if (!element) return;
      element.focus();
      const position = start + variable.length;
      element.setSelectionRange(position, position);
    });
  }

  function handleSelectTemplate(value: string) {
    setTemplateId(value);
    if (value === "__none__") return;
    const template = templates.find((item) => item.id === value);
    if (template) setMessageBody(template.body);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);

    if (name.trim().length < 2) {
      setError("Informe um nome para a campanha.");
      return;
    }
    if (!messageBody.trim()) {
      setError("Informe a mensagem da campanha.");
      return;
    }
    if (weekdays.length === 0) {
      setError("Selecione ao menos um dia da semana.");
      return;
    }
    const rules: Record<string, unknown> = {};
    if (segment === "FREQUENT") rules.minOrders = Number(minOrders) || 3;
    if (segment === "VIP") rules.minSpent = Number(minSpent) || 300;
    if (segment === "NEW") rules.newDays = Number(newDays) || 30;

    const payload: CampaignInput = {
      name: name.trim(),
      description: description.trim() || null,
      messageBody: messageBody.trim(),
      templateId: templateId === "__none__" ? null : templateId,
      segment,
      segmentRules: Object.keys(rules).length > 0 ? rules : null,
      inactiveDays:
        segment === "INACTIVE" || segment === "NO_PURCHASE_DAYS"
          ? Number(inactiveDays) || 30
          : null,
      startDate: startDate || null,
      endDate: endDate || null,
      startTime,
      endTime,
      weekdays,
      dailyLimit: Number(dailyLimit) || 200,
      intervalMinSeconds: Number(intervalMinSeconds) || 30,
      intervalMaxSeconds: Number(intervalMaxSeconds) || 90,
      minIntervalDays: minIntervalMode === "auto" ? null : Number(minIntervalMode),
      instanceId: instanceId === "__auto__" ? null : instanceId,
    };
    if (trackingCode.trim()) payload.trackingCode = trackingCode.trim().toLowerCase();

    setSaving(true);
    try {
      const saved = campaign
        ? await marketingIntelligentService.updateCampaign(campaign.id, payload)
        : await marketingIntelligentService.createCampaign(payload);
      toast.success(campaign ? "Campanha atualizada." : "Campanha criada como rascunho.");
      onSaved(saved);
      onOpenChange(false);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar a campanha.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Editar campanha" : "Nova campanha de WhatsApp"}
            </DialogTitle>
            <DialogDescription>
              Configure público, mensagem, agendamento e controle de frequência. Os envios são
              distribuídos automaticamente pelo worker.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive">
                <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="campaign-name">Nome da campanha</Label>
                <Input
                  id="campaign-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex: Promoção de pães da semana"
                  maxLength={120}
                  disabled={saving}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="campaign-description">Descrição (opcional)</Label>
                <Input
                  id="campaign-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Objetivo ou observações internas"
                  maxLength={500}
                  disabled={saving}
                />
              </div>
            </div>

            <section className="space-y-3 rounded-2xl border p-4">
              <div className="flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold">Mensagem</h3>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-template">Modelo de mensagem</Label>
                  <Select
                    value={templateId}
                    onValueChange={handleSelectTemplate}
                    disabled={saving}
                  >
                    <SelectTrigger id="campaign-template">
                      <SelectValue placeholder="Mensagem personalizada" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Mensagem personalizada</SelectItem>
                      {templates.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setTemplatesOpen(true)}
                    disabled={saving}
                  >
                    <FileText />
                    Gerenciar modelos
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="campaign-message">Mensagem da campanha</Label>
                <div className="flex flex-wrap gap-1.5">
                  {CAMPAIGN_VARIABLES.map((variable) => (
                    <button
                      key={variable.key}
                      type="button"
                      onClick={() => insertVariable(variable.key)}
                      disabled={saving}
                      title={variable.label}
                      className="rounded-lg border bg-muted/40 px-2 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                    >
                      {variable.key}
                    </button>
                  ))}
                </div>
                <Textarea
                  id="campaign-message"
                  ref={textareaRef}
                  value={messageBody}
                  onChange={(event) => setMessageBody(event.target.value)}
                  placeholder="Olá {{primeiro_nome}}! Sentimos sua falta na {{empresa}}. Veja as novidades do cardápio: {{link}}"
                  rows={6}
                  maxLength={4000}
                  disabled={saving}
                />
                <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                  <Variable className="mt-0.5 h-3 w-3 shrink-0" />
                  Variáveis sem valor usam padrões seguros. O link rastreável é adicionado
                  automaticamente ao final quando {"{{link}}"} não é usado. Clique em uma
                  variável para inserir na posição do cursor.
                </p>
                {selectedTemplate && (
                  <Badge variant="outline" className="mt-1">
                    Modelo selecionado: {selectedTemplate.name}
                  </Badge>
                )}
                <div className="mt-2 rounded-xl border bg-muted/30 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                    <Eye className="h-3.5 w-3.5" />
                    Prévia com valores padrão
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed">
                    {messageBody
                      .replace(/\{\{\s*nome\s*\}\}/gi, "Maria Silva")
                      .replace(/\{\{\s*primeiro_nome\s*\}\}/gi, "Maria")
                      .replace(/\{\{\s*empresa\s*\}\}/gi, "Minha Empresa")
                      .replace(/\{\{\s*telefone\s*\}\}/gi, "(11) 99999-9999")
                      .replace(/\{\{\s*data\s*\}\}/gi, "02/01/2027")
                      .replace(/\{\{\s*hora\s*\}\}/gi, "10:00")
                      .replace(/\{\{\s*ultimo_pedido\s*\}\}/gi, "20/12/2026")
                      .replace(/\{\{\s*dias_sem_comprar\s*\}\}/gi, "13")
                      .replace(/\{\{\s*valor_ultimo_pedido\s*\}\}/gi, "R$ 45,90")
                      .replace(
                        /\{\{\s*link\s*\}\}/gi,
                        "https://pedeja.exemplo/cardapio/loja?campanha=promo",
                      ) || "Digite sua mensagem para visualizar a prévia."}
                  </p>
                </div>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border p-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold">Segmentação e frequência</h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-segment">Público da campanha</Label>
                  <Select
                    value={segment}
                    onValueChange={(value) => setSegment(value as CampaignSegmentValue)}
                    disabled={saving}
                  >
                    <SelectTrigger id="campaign-segment">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CAMPAIGN_SEGMENTS.map((value) => (
                        <SelectItem key={value} value={value}>
                          {CAMPAIGN_SEGMENT_LABELS[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">
                    A lista é calculada automaticamente na ativação da campanha.
                  </p>
                </div>
                {(segment === "INACTIVE" || segment === "NO_PURCHASE_DAYS") && (
                  <div className="space-y-1.5">
                    <Label htmlFor="campaign-inactive-days">Sem comprar há (dias)</Label>
                    <Input
                      id="campaign-inactive-days"
                      type="number"
                      min={1}
                      max={3650}
                      value={inactiveDays}
                      onChange={(event) => setInactiveDays(event.target.value)}
                      disabled={saving}
                    />
                  </div>
                )}
                {segment === "FREQUENT" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="campaign-min-orders">Mínimo de pedidos</Label>
                    <Input
                      id="campaign-min-orders"
                      type="number"
                      min={1}
                      max={1000}
                      value={minOrders}
                      onChange={(event) => setMinOrders(event.target.value)}
                      disabled={saving}
                    />
                  </div>
                )}
                {segment === "VIP" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="campaign-min-spent">Gasto mínimo total (R$)</Label>
                    <Input
                      id="campaign-min-spent"
                      type="number"
                      min={1}
                      value={minSpent}
                      onChange={(event) => setMinSpent(event.target.value)}
                      disabled={saving}
                    />
                  </div>
                )}
                {segment === "NEW" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="campaign-new-days">Cliente novo nos últimos (dias)</Label>
                    <Input
                      id="campaign-new-days"
                      type="number"
                      min={1}
                      max={3650}
                      value={newDays}
                      onChange={(event) => setNewDays(event.target.value)}
                      disabled={saving}
                    />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-min-interval">Intervalo mínimo entre campanhas</Label>
                  <Select
                    value={minIntervalMode}
                    onValueChange={setMinIntervalMode}
                    disabled={saving}
                  >
                    <SelectTrigger id="campaign-min-interval">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Usar configuração da empresa</SelectItem>
                      <SelectItem value="0">Sem intervalo mínimo</SelectItem>
                      <SelectItem value="7">7 dias</SelectItem>
                      <SelectItem value="15">15 dias</SelectItem>
                      <SelectItem value="30">30 dias</SelectItem>
                      <SelectItem value="60">60 dias</SelectItem>
                      <SelectItem value="90">90 dias</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-instance">Instância do WhatsApp</Label>
                  <Select value={instanceId} onValueChange={setInstanceId} disabled={saving}>
                    <SelectTrigger id="campaign-instance">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__auto__">Automática (padrão conectada)</SelectItem>
                      {instances.map((instance) => (
                        <SelectItem key={instance.id} value={instance.id}>
                          {instance.name} — {instance.status === "CONNECTED" ? "🟢 Conectado" : instance.status === "CONNECTING" ? "🟡 Conectando" : "🔴 Desconectado"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border p-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold">Agendamento e distribuição</h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-start-date">Data inicial</Label>
                  <Input
                    id="campaign-start-date"
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-end-date">Data final</Label>
                  <Input
                    id="campaign-end-date"
                    type="date"
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-start-time">Horário inicial</Label>
                  <Input
                    id="campaign-start-time"
                    type="time"
                    value={startTime}
                    onChange={(event) => setStartTime(event.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-end-time">Horário final</Label>
                  <Input
                    id="campaign-end-time"
                    type="time"
                    value={endTime}
                    onChange={(event) => setEndTime(event.target.value)}
                    disabled={saving}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Dias da semana</Label>
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((day) => {
                    const active = weekdays.includes(day.value);
                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => toggleWeekday(day.value)}
                        disabled={saving}
                        className={
                          active
                            ? "rounded-xl border border-transparent bg-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-sm"
                            : "rounded-xl border bg-background px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:border-primary/40 hover:text-primary"
                        }
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-daily-limit">Máximo de mensagens por dia</Label>
                  <Input
                    id="campaign-daily-limit"
                    type="number"
                    min={1}
                    max={100000}
                    value={dailyLimit}
                    onChange={(event) => setDailyLimit(event.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-interval-min">Intervalo mínimo (segundos)</Label>
                  <Input
                    id="campaign-interval-min"
                    type="number"
                    min={1}
                    max={86400}
                    value={intervalMinSeconds}
                    onChange={(event) => setIntervalMinSeconds(event.target.value)}
                    disabled={saving}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="campaign-interval-max">Intervalo máximo (segundos)</Label>
                  <Input
                    id="campaign-interval-max"
                    type="number"
                    min={1}
                    max={86400}
                    value={intervalMaxSeconds}
                    onChange={(event) => setIntervalMaxSeconds(event.target.value)}
                    disabled={saving}
                  />
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                As mensagens são distribuídas ao longo do horário e dos dias escolhidos,
                respeitando o limite diário e um intervalo aleatório entre cada envio. Nunca
                todas são enviadas ao mesmo tempo.
              </p>
            </section>

            <section className="space-y-3 rounded-2xl border p-4">
              <div className="flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-bold">Rastreamento</h3>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="campaign-tracking-code">
                  Código de rastreamento (opcional)
                </Label>
                <Input
                  id="campaign-tracking-code"
                  value={trackingCode}
                  onChange={(event) =>
                    setTrackingCode(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                  }
                  placeholder="Ex: promo-paes (deixe em branco para gerar automaticamente)"
                  maxLength={60}
                  disabled={saving}
                  className="font-mono"
                />
                <p className="text-[11px] text-muted-foreground">
                  O link rastreável terá o formato{" "}
                  <code className="font-mono">/cardapio/seu-slug?campanha=codigo&amp;cid=cliente</code>.
                </p>
              </div>
            </section>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}
                {saving ? "Salvando..." : editing ? "Salvar campanha" : "Criar campanha"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <TemplateManagerDialog
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        templates={templates}
        onChanged={loadTemplates}
        onSelected={(template) => {
          setTemplateId(template.id);
          setMessageBody(template.body);
        }}
      />
    </>
  );
}
