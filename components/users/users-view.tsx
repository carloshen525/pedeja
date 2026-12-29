"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageContainer, PageHeader } from "@/components/layout/page";
import { RoleBadge } from "@/components/users/role-badge";
import { UserDialog } from "@/components/users/user-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useRealtime } from "@/hooks/use-realtime";
import { useSession } from "@/hooks/use-session";
import { cn, initials } from "@/lib/utils";
import { ApiClientError } from "@/services/api-client";
import { usersService } from "@/services/users.service";
import type { UserDTO } from "@/types/user";

function sortUsers(list: UserDTO[]): UserDTO[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export function UsersView() {
  const router = useRouter();
  const session = useSession();
  const { usersRevision } = useRealtime();

  const [users, setUsers] = useState<UserDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserDTO | null>(null);
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());

  const togglingRef = useRef<Set<string>>(new Set());
  const loadSequence = useRef(0);
  const initialRevision = useRef(usersRevision);

  const loadUsers = useCallback(async (showLoading = true) => {
    const sequence = ++loadSequence.current;
    if (showLoading) setLoading(true);
    setError(null);

    try {
      const list = await usersService.list();
      if (sequence !== loadSequence.current) return;
      setUsers(sortUsers(list));
    } catch (requestError) {
      if (sequence !== loadSequence.current) return;
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível carregar os usuários. Tente novamente.",
      );
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers(true);
  }, [loadUsers]);

  useEffect(() => {
    if (usersRevision === initialRevision.current) return;
    const timer = window.setTimeout(() => void loadUsers(false), 150);
    return () => window.clearTimeout(timer);
  }, [usersRevision, loadUsers]);

  const stats = useMemo(() => {
    const active = users.filter((user) => user.active).length;
    const admins = users.filter(
      (user) => user.role === "ADMIN" && user.active,
    ).length;
    return { active, inactive: users.length - active, admins };
  }, [users]);

  function openNewUser() {
    setEditingUser(null);
    setDialogOpen(true);
  }

  function openEditUser(user: UserDTO) {
    setEditingUser(user);
    setDialogOpen(true);
  }

  function handleSaved(saved: UserDTO) {
    setUsers((previous) => {
      const exists = previous.some((user) => user.id === saved.id);
      const next = exists
        ? previous.map((user) => (user.id === saved.id ? saved : user))
        : [...previous, saved];
      return sortUsers(next);
    });
    setDialogOpen(false);
    setEditingUser(null);

    if (saved.id === session.id) {
      router.refresh();
    }
  }

  function markToggling(userId: string, pending: boolean) {
    if (pending) {
      togglingRef.current.add(userId);
    } else {
      togglingRef.current.delete(userId);
    }
    setTogglingIds(new Set(togglingRef.current));
  }

  async function handleToggleActive(user: UserDTO, active: boolean) {
    if (user.id === session.id) {
      toast.error("Você não pode desativar o seu próprio usuário.");
      return;
    }
    if (togglingRef.current.has(user.id)) return;

    markToggling(user.id, true);
    try {
      const updated = await usersService.update(user.id, { active });
      setUsers((previous) =>
        previous.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success(
        active
          ? `"${user.name}" foi reativado.`
          : `"${user.name}" foi desativado.`,
      );
    } catch (requestError) {
      toast.error(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível alterar o status do usuário.",
      );
    } finally {
      markToggling(user.id, false);
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="Usuários"
        description="Gerencie os acessos da equipe e defina o que cada perfil pode visualizar."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => void loadUsers(false)}
              disabled={loading}
              aria-label="Atualizar usuários"
              title="Atualizar usuários"
              className="px-3.5"
            >
              <RefreshCw className={cn(loading && "animate-spin")} />
            </Button>
            <Button type="button" size="lg" onClick={openNewUser}>
              <Plus />
              Novo usuário
            </Button>
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-soft">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Users className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Equipe cadastrada
            </p>
            <p className="text-xl font-bold leading-tight">{users.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-soft">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Usuários ativos
            </p>
            <p className="text-xl font-bold leading-tight">
              {stats.active}
              <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                {stats.inactive} inativo{stats.inactive === 1 ? "" : "s"}
              </span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-soft">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Administradores ativos
            </p>
            <p className="text-xl font-bold leading-tight">{stats.admins}</p>
          </div>
        </div>
      </div>

      {loading ? (
        <Card className="overflow-hidden">
          <div className="space-y-3 p-5">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="flex items-center gap-4">
                <Skeleton className="h-11 w-11 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/4" />
                  <Skeleton className="h-3 w-1/5" />
                </div>
                <Skeleton className="h-7 w-24 rounded-full" />
              </div>
            ))}
          </div>
        </Card>
      ) : error ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <p className="font-semibold">Não foi possível carregar os usuários</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">{error}</p>
          <Button
            type="button"
            variant="outline"
            className="mt-5"
            onClick={() => void loadUsers(true)}
          >
            <RefreshCw />
            Tentar novamente
          </Button>
        </div>
      ) : users.length === 0 ? (
        <div className="flex min-h-[36vh] flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 p-8 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
            <UserPlus className="h-7 w-7" />
          </span>
          <h3 className="mt-4 text-xl font-bold tracking-tight">
            Nenhum usuário cadastrado
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            Cadastre o primeiro usuário para liberar o acesso da equipe.
          </p>
          <Button type="button" className="mt-5" onClick={openNewUser}>
            <Plus />
            Novo usuário
          </Button>
        </div>
      ) : (
        <>
          <Card className="hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Usuário</TableHead>
                  <TableHead>Perfil</TableHead>
                  <TableHead>Ativo</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => {
                  const isSelf = user.id === session.id;
                  const toggling = togglingIds.has(user.id);

                  return (
                    <TableRow
                      key={user.id}
                      className={cn(toggling && "opacity-70", !user.active && "opacity-75")}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span
                            className={cn(
                              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold",
                              user.active
                                ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {initials(user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 truncate font-semibold">
                              {user.name}
                              {isSelf && (
                                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                                  Você
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              @{user.username}
                              {user.email ? ` · ${user.email}` : ""}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <RoleBadge role={user.role} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Switch
                            checked={user.active}
                            disabled={isSelf || toggling}
                            onCheckedChange={(checked) =>
                              void handleToggleActive(user, checked)
                            }
                            aria-label={`${user.active ? "Desativar" : "Ativar"} ${user.name}`}
                          />
                          <span
                            className={cn(
                              "text-xs font-semibold",
                              user.active
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-muted-foreground",
                            )}
                          >
                            {user.active ? "Ativo" : "Inativo"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => openEditUser(user)}
                          aria-label={`Editar ${user.name}`}
                          title="Editar usuário"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Pencil />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          <div className="space-y-3 md:hidden">
            {users.map((user) => {
              const isSelf = user.id === session.id;
              const toggling = togglingIds.has(user.id);

              return (
                <Card
                  key={user.id}
                  className={cn("p-4", toggling && "opacity-70", !user.active && "opacity-80")}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold",
                          user.active
                            ? "bg-gradient-to-br from-orange-500 to-amber-500 text-white"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {initials(user.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 font-semibold leading-snug">
                          {user.name}
                          {isSelf && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                              Você
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          @{user.username}
                              {user.email ? ` · ${user.email}` : ""}
                        </p>
                        <div className="mt-2">
                          <RoleBadge role={user.role} />
                        </div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openEditUser(user)}
                      aria-label={`Editar ${user.name}`}
                      className="shrink-0 text-muted-foreground hover:text-foreground"
                    >
                      <Pencil />
                    </Button>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t pt-3">
                    <span
                      className={cn(
                        "text-xs font-semibold",
                        user.active
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-muted-foreground",
                      )}
                    >
                      {user.active ? "Acesso ativo" : "Acesso desativado"}
                    </span>
                    <Switch
                      checked={user.active}
                      disabled={isSelf || toggling}
                      onCheckedChange={(checked) =>
                        void handleToggleActive(user, checked)
                      }
                      aria-label={`${user.active ? "Desativar" : "Ativar"} ${user.name}`}
                    />
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <div className="mt-6 rounded-2xl border bg-card/60 p-4 text-xs leading-relaxed text-muted-foreground">
        <span className="font-semibold text-foreground">Permissões por perfil:</span>{" "}
        Administrador acessa todas as telas; Atendente cuida das comandas e do
        dashboard; Caixa visualiza o dashboard e fecha comandas; Cozinha acessa
        somente a tela de pedidos em preparo.
      </div>

      <UserDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingUser(null);
        }}
        user={editingUser}
        currentUserId={session.id}
        onSaved={handleSaved}
      />
    </PageContainer>
  );
}
