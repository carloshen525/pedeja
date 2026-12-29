"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CircleAlert,
  Eye,
  EyeOff,
  Loader2,
  Save,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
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
  type Role,
} from "@/lib/permissions";
import { ApiClientError } from "@/services/api-client";
import { usersService } from "@/services/users.service";
import type { UserDTO } from "@/types/user";

interface UserDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserDTO | null;
  currentUserId: string;
  onSaved: (user: UserDTO) => void;
}

export function UserDialog({
  open,
  onOpenChange,
  user,
  currentUserId,
  onSaved,
}: UserDialogProps) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<Role>("ATTENDANT");
  const [active, setActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editingSelf = Boolean(user && user.id === currentUserId);

  useEffect(() => {
    if (!open) return;

    setError(null);
    setSubmitting(false);
    setShowPassword(false);

    if (user) {
      setName(user.name);
      setUsername(user.username);
      setEmail(user.email ?? "");
      setPassword("");
      setRole(user.role);
      setActive(user.active);
    } else {
      setName("");
      setUsername("");
      setEmail("");
      setPassword("");
      setRole("ATTENDANT");
      setActive(true);
    }
  }, [open, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedName = name.trim();
    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setError("Informe o nome completo com pelo menos 2 caracteres.");
      return;
    }
    if (normalizedUsername.length < 3) {
      setError("O nome de usuário deve ter pelo menos 3 caracteres.");
      return;
    }
    if (!/^[a-z0-9._-]+$/.test(normalizedUsername)) {
      setError(
        "Use apenas letras, números, ponto, hífen ou sublinhado no nome de usuário.",
      );
      return;
    }
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Informe um email válido ou deixe o campo em branco.");
      return;
    }
    if (!user && password.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (user && password.length > 0 && password.length < 6) {
      setError("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      let saved: UserDTO;

      if (user) {
        saved = await usersService.update(user.id, {
          name: trimmedName,
          username: normalizedUsername,
          email: normalizedEmail || null,
          role: editingSelf ? user.role : role,
          active: editingSelf ? user.active : active,
          ...(password.length > 0 ? { password } : {}),
        });
        toast.success("Usuário atualizado com sucesso.");
      } else {
        saved = await usersService.create({
          name: trimmedName,
          username: normalizedUsername,
          email: normalizedEmail || null,
          password,
          role,
          active,
        });
        toast.success("Usuário criado com sucesso.");
      }

      onSaved(saved);
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível salvar o usuário. Tente novamente.",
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
            <UserPlus className="h-5 w-5" />
          </div>
          <DialogTitle>{user ? "Editar usuário" : "Novo usuário"}</DialogTitle>
          <DialogDescription>
            {user
              ? "Atualize os dados de acesso e as permissões do usuário."
              : "Crie um acesso com usuário e senha e escolha o perfil de permissão."}
          </DialogDescription>
        </DialogHeader>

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

          <div className="space-y-2">
            <Label htmlFor="user-name">Nome</Label>
            <Input
              id="user-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex: Maria Silva"
              maxLength={80}
              autoComplete="off"
              autoFocus
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="user-email">Email (opcional)</Label>
            <Input
              id="user-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Ex: maria@empresa.com"
              maxLength={120}
              autoComplete="off"
              disabled={submitting}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="user-username">Usuário</Label>
              <Input
                id="user-username"
                value={username}
                onChange={(event) => setUsername(event.target.value.toLowerCase())}
                placeholder="Ex: maria"
                maxLength={30}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                disabled={submitting}
              />
              <p className="text-[11px] text-muted-foreground">
                Letras, números, ponto, hífen ou sublinhado.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="user-password">
                {user ? "Nova senha" : "Senha"}
              </Label>
              <div className="relative">
                <Input
                  id="user-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={user ? "Deixe em branco para manter" : "Mínimo de 6 caracteres"}
                  maxLength={100}
                  autoComplete="new-password"
                  disabled={submitting}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {user
                  ? "Preencha apenas se quiser definir uma nova senha."
                  : "Mínimo de 6 caracteres."}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="user-role">Perfil de acesso</Label>
            <Select
              value={role}
              onValueChange={(value) => setRole(value as Role)}
              disabled={submitting || editingSelf}
            >
              <SelectTrigger id="user-role">
                <SelectValue placeholder="Selecione o perfil" />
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

          <div className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-3.5 py-3">
            <div>
              <Label htmlFor="user-active" className="cursor-pointer">
                Usuário ativo
              </Label>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {editingSelf
                  ? "Você não pode desativar o seu próprio usuário."
                  : "Usuários inativos não conseguem fazer login no sistema."}
              </p>
            </div>
            <Switch
              id="user-active"
              checked={active}
              onCheckedChange={setActive}
              disabled={submitting || editingSelf}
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
                  {user ? "Salvar alterações" : "Criar usuário"}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
