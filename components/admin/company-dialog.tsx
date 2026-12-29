"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  CircleAlert,
  Loader2,
  Save,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { BrandingLogoField } from "@/components/admin/branding-logo-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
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
import {
  COMPANY_STATUS_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
} from "@/lib/company";
import { addDays, formatDateKey } from "@/lib/dates";
import { formatCurrency } from "@/lib/format";
import { ApiClientError } from "@/services/api-client";
import { adminService } from "@/services/admin.service";
import type { AdminCompanyDTO, PlanDTO } from "@/types/admin";

interface CompanyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  company: AdminCompanyDTO | null;
  plans: PlanDTO[];
  onSaved: (company: AdminCompanyDTO) => void;
}

const SUBSCRIPTION_OPTIONS = [
  "ACTIVE",
  "TRIAL",
  "SUSPENDED",
  "EXPIRED",
  "CANCELED",
] as const;

export function CompanyDialog({
  open,
  onOpenChange,
  company,
  plans,
  onSaved,
}: CompanyDialogProps) {
  const [name, setName] = useState("");
  const [responsibleName, setResponsibleName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [planId, setPlanId] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "BLOCKED">("ACTIVE");
  const [subscriptionStatus, setSubscriptionStatus] =
    useState<(typeof SUBSCRIPTION_OPTIONS)[number]>("TRIAL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [removeExistingLogo, setRemoveExistingLogo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectablePlans = plans.filter(
    (plan) => plan.active || plan.id === company?.plan?.id,
  );
  const firstPlanId = selectablePlans[0]?.id ?? plans[0]?.id ?? "";

  useEffect(() => {
    if (!open) return;

    setError(null);
    setSubmitting(false);
    setLogoFile(null);
    setRemoveExistingLogo(false);
    setAdminUsername("");
    setAdminEmail("");
    setAdminPassword("");

    const today = new Date();
    if (company) {
      setName(company.name);
      setResponsibleName(company.responsibleName);
      setEmail(company.email);
      setPhone(company.phone ?? "");
      setPlanId(company.plan?.id ?? firstPlanId);
      setStatus(company.status);
      setSubscriptionStatus(company.subscriptionStatus);
      setStartDate(
        company.subscriptionStartDate
          ? formatDateKey(new Date(company.subscriptionStartDate))
          : "",
      );
      setEndDate(
        company.subscriptionEndDate
          ? formatDateKey(new Date(company.subscriptionEndDate))
          : "",
      );
    } else {
      setName("");
      setResponsibleName("");
      setEmail("");
      setPhone("");
      setPlanId(firstPlanId);
      setStatus("ACTIVE");
      setSubscriptionStatus("TRIAL");
      setStartDate(formatDateKey(today));
      setEndDate(formatDateKey(addDays(today, 30)));
    }
  }, [open, company, firstPlanId]);

  function handleRemoveLogo() {
    setLogoFile(null);
    setRemoveExistingLogo(Boolean(company?.logoUrl));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    if (name.trim().length < 2) {
      setError("Informe o nome da empresa.");
      return;
    }
    if (responsibleName.trim().length < 2) {
      setError("Informe o nome do responsável.");
      return;
    }
    if (!planId) {
      setError("Selecione um plano.");
      return;
    }
    if (!company) {
      if (adminUsername.trim().length < 3) {
        setError("Informe um nome de usuário para o administrador da empresa.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail.trim())) {
        setError("Informe um email de acesso válido para o administrador.");
        return;
      }
      if (adminPassword.length < 6) {
        setError("A senha inicial deve ter pelo menos 6 caracteres.");
        return;
      }
    }
    if (startDate && endDate && endDate < startDate) {
      setError("A data de vencimento deve ser posterior à data de início.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const commonPayload = {
        name: name.trim(),
        responsibleName: responsibleName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        planId,
        status,
        subscriptionStatus,
        subscriptionStartDate: startDate || null,
        subscriptionEndDate: endDate || null,
      };

      const saved = company
        ? await adminService.companies.update(
            company.id,
            {
              ...commonPayload,
              removeLogo: !logoFile && removeExistingLogo,
            },
            { logoFile },
          )
        : await adminService.companies.create(
            {
              ...commonPayload,
              adminUsername: adminUsername.trim().toLowerCase(),
              adminEmail: adminEmail.trim().toLowerCase(),
              adminPassword,
            },
            { logoFile },
          );

      toast.success(
        company
          ? "Empresa atualizada com sucesso."
          : "Empresa cadastrada com sucesso.",
      );
      onSaved(saved);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar a empresa. Tente novamente.",
      );
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Building2 className="h-5 w-5" />
          </div>
          <DialogTitle>{company ? "Editar empresa" : "Nova empresa"}</DialogTitle>
          <DialogDescription>
            {company
              ? "Atualize os dados cadastrais, o plano, a assinatura e o status da empresa."
              : "Cadastre um novo estabelecimento, defina o plano e crie o acesso inicial do administrador."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm font-medium text-destructive animate-fade-in"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)] md:items-start md:gap-5">
            <BrandingLogoField
              label="Logo da empresa"
              file={logoFile}
              existingLogoUrl={company?.logoUrl ?? null}
              removeExisting={removeExistingLogo}
              onFileChange={(file) => {
                setLogoFile(file);
                if (file) setRemoveExistingLogo(false);
              }}
              onRestoreExisting={() => setLogoFile(null)}
              onRemoveImage={handleRemoveLogo}
              disabled={submitting}
            />

            <div className="min-w-0 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="company-name">Nome da empresa</Label>
                <Input
                  id="company-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex: Padaria Pão Dourado"
                  maxLength={100}
                  autoFocus
                  autoComplete="off"
                  disabled={submitting}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="company-responsible">Responsável</Label>
                  <Input
                    id="company-responsible"
                    value={responsibleName}
                    onChange={(event) => setResponsibleName(event.target.value)}
                    placeholder="Ex: Maria Silva"
                    maxLength={80}
                    autoComplete="off"
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company-phone">Telefone</Label>
                  <Input
                    id="company-phone"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="(11) 99999-9999"
                    maxLength={30}
                    autoComplete="off"
                    disabled={submitting}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="company-email">Email de contato</Label>
                <Input
                  id="company-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="contato@empresa.com"
                  maxLength={120}
                  autoComplete="off"
                  disabled={submitting}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="company-plan">Plano</Label>
                  <Select
                    value={planId}
                    onValueChange={setPlanId}
                    disabled={submitting || selectablePlans.length === 0}
                  >
                    <SelectTrigger id="company-plan">
                      <SelectValue placeholder="Selecione o plano" />
                    </SelectTrigger>
                    <SelectContent>
                      {selectablePlans.map((plan) => (
                        <SelectItem key={plan.id} value={plan.id}>
                          {plan.name} · {formatCurrency(plan.monthlyPrice)}/mês
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="company-status">Status da empresa</Label>
                  <Select
                    value={status}
                    onValueChange={(value) => setStatus(value as "ACTIVE" | "BLOCKED")}
                    disabled={submitting}
                  >
                    <SelectTrigger id="company-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ACTIVE">{COMPANY_STATUS_LABELS.ACTIVE}</SelectItem>
                      <SelectItem value="BLOCKED">{COMPANY_STATUS_LABELS.BLOCKED}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border bg-muted/25 p-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Assinatura
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="company-subscription-status">Status da assinatura</Label>
                <Select
                  value={subscriptionStatus}
                  onValueChange={(value) =>
                    setSubscriptionStatus(value as (typeof SUBSCRIPTION_OPTIONS)[number])
                  }
                  disabled={submitting}
                >
                  <SelectTrigger id="company-subscription-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUBSCRIPTION_OPTIONS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {SUBSCRIPTION_STATUS_LABELS[option]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="company-start-date">Data de início</Label>
                <Input
                  id="company-start-date"
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  disabled={submitting}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company-end-date">Data de vencimento</Label>
                <Input
                  id="company-end-date"
                  type="date"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  disabled={submitting}
                  className="tabular-nums"
                />
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
              Empresas bloqueadas ou com assinatura suspensa/vencida têm o acesso
              dos usuários impedido automaticamente. Deixe a data de vencimento em
              branco para não expirar.
            </p>
          </div>

          {!company && (
            <div className="rounded-2xl border bg-muted/25 p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold">Acesso do administrador da empresa</p>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Este será o usuário com acesso total ao ambiente da empresa. Ele
                entra pela tela normal de login usando o usuário e a senha abaixo.
              </p>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="company-admin-username">Usuário</Label>
                  <Input
                    id="company-admin-username"
                    value={adminUsername}
                    onChange={(event) =>
                      setAdminUsername(event.target.value.toLowerCase())
                    }
                    placeholder="Ex: padaria"
                    maxLength={30}
                    autoComplete="off"
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company-admin-email">Email de acesso</Label>
                  <Input
                    id="company-admin-email"
                    type="email"
                    value={adminEmail}
                    onChange={(event) => setAdminEmail(event.target.value)}
                    placeholder="admin@empresa.com"
                    maxLength={120}
                    autoComplete="off"
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="company-admin-password">Senha inicial</Label>
                  <Input
                    id="company-admin-password"
                    type="password"
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    maxLength={100}
                    autoComplete="new-password"
                    disabled={submitting}
                  />
                </div>
              </div>
            </div>
          )}

          <DialogFooter className="pt-1">
            <DialogClose asChild>
              <Button type="button" variant="outline" disabled={submitting}>
                Cancelar
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={submitting || selectablePlans.length === 0}
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save />
                  {company ? "Salvar alterações" : "Cadastrar empresa"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
