"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  CircleAlert,
  Eye,
  EyeOff,
  Loader2,
  Save,
  UserRoundCog,
} from "lucide-react";
import { toast } from "sonner";
import { RoleBadge } from "@/components/users/role-badge";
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
import { Switch } from "@/components/ui/switch";
import {
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  TENANT_ROLES,
  type TenantRole,
} from "@/lib/permissions";
import { ApiClientError } from "@/services/api-client";
import { adminService } from "@/services/admin.service";
import type { AdminUserDTO } from "@/types/admin";

interface AdminUserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AdminUserDTO | null;
  onSaved: (user: AdminUserDTO) => void;
}

export function AdminUserDialog({
  open,
  onOpenChange,
  user,
  onSaved,
}: AdminUserDialogProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TenantRole>("ATTENDANT");
  const [active, setActive] = useState(true);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setName(user.name);
    setEmail(user.email ?? "");
    setRole(user.role);
    setActive(user.active);
    setPassword("");
    setShowPassword(false);
    setSubmitting(false);
    setError(null);
  }, [open, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || submitting) return;

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setError("Informe o nome com pelo menos 2 caracteres.");
      return;
    }
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Informe um email válido ou deixe o campo em branco.");
      return;
    }
    if (password.length > 0 && password.length < 6) {
      setError("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const updated = await adminService.users.update(user.id, {
        name: trimmedName,
        email: normalizedEmail || null,
        role,
        active,
        ...(password.length > 0 ? { password } : {}),
      });
      toast.success("Usuário atualizado com sucesso.");
      onSaved(updated);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível atualizar o usuário.",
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <UserRoundCog className="h-5 w-5" />
          </div>
          <DialogTitle>Editar usuário</DialogTitle>
          <DialogDescription>
            Atualize os dados, o cargo, as permissões e o status de acesso deste
            usuário.
          </DialogDescription>
        </DialogHeader>

        {user && (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm font-medium text-destructive animate-fade-in"
              >
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/35 px-3.5 py-3">
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <Building2 className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate font-semibold">
                  {user.company?.name ?? "Sem empresa"}
                </span>
              </div>
              <RoleBadge role={user.role} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="admin-user-name">Nome</Label>
              <Input
                id="admin-user-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                disabled={submitting}
                autoComplete="off"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="admin-user-email">Email</Label>
              <Input
                id="admin-user-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="email@empresa.com"
                maxLength={120}
                disabled={submitting}
                autoComplete="off"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="admin-user-role">Cargo / permissão</Label>
              <Select
                value={role}
                onValueChange={(value) => setRole(value as TenantRole)}
                disabled={submitting}
              >
                <SelectTrigger id="admin-user-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TENANT_ROLES.map((item) => (
                    <SelectItem key={item} value={item}>
                      {ROLE_LABELS[item]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="rounded-xl bg-muted/50 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                {ROLE_DESCRIPTIONS[role]}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="admin-user-password">Redefinir senha (opcional)</Label>
              <div className="relative">
                <Input
                  id="admin-user-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Deixe em branco para manter a senha atual"
                  maxLength={100}
                  autoComplete="new-password"
                  disabled={submitting}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-3.5 py-3">
              <div>
                <Label htmlFor="admin-user-active" className="cursor-pointer">
                  Usuário ativo
                </Label>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Usuários bloqueados não conseguem fazer login nem manter sessões abertas.
                </p>
              </div>
              <Switch
                id="admin-user-active"
                checked={active}
                onCheckedChange={setActive}
                disabled={submitting}
              />
            </div>

            <DialogFooter className="pt-1">
              <DialogClose asChild>
                <Button type="button" variant="outline" disabled={submitting}>
                  Cancelar
                </Button>
              </DialogClose>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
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
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
