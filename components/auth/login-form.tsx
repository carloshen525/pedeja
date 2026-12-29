"use client";

import { useState, type FormEvent } from "react";
import {
  ChefHat,
  CircleAlert,
  ClipboardList,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  ShieldCheck,
  UserRound,
  Wallet,
  Wifi,
  type LucideIcon,
} from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePlatformBranding } from "@/hooks/use-platform-branding";
import {
  canAccessPath,
  getHomeForRole,
  type Role,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { ApiClientError, apiRequest } from "@/services/api-client";
import type { SessionUser } from "@/types/user";

interface LoginFormProps {
  showDemoCredentials: boolean;
  nextPath?: string;
}

interface DemoAccount {
  role: Role;
  label: string;
  username: string;
  password: string;
  icon: LucideIcon;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: "ADMIN",
    label: "Administrador",
    username: "admin",
    password: "admin123",
    icon: ShieldCheck,
  },
  {
    role: "ATTENDANT",
    label: "Atendente",
    username: "atendente",
    password: "atendente123",
    icon: ClipboardList,
  },
  {
    role: "CASHIER",
    label: "Caixa",
    username: "caixa",
    password: "caixa123",
    icon: Wallet,
  },
  {
    role: "KITCHEN",
    label: "Cozinha",
    username: "cozinha",
    password: "cozinha123",
    icon: ChefHat,
  },
];

const HIGHLIGHTS = [
  {
    icon: Wifi,
    title: "Tempo real de verdade",
    description:
      "Cada item lançado, status alterado ou comanda fechada aparece na hora em todos os computadores.",
  },
  {
    icon: ClipboardList,
    title: "Poucos cliques",
    description:
      "Abra a comanda, toque nos produtos e envie para a cozinha sem burocracia.",
  },
  {
    icon: ChefHat,
    title: "Cada setor na sua tela",
    description:
      "Salão, cozinha e caixa trabalhando sincronizados, cada um com o que precisa.",
  },
];

function resolveDestination(role: Role, nextPath?: string): string {
  if (
    nextPath &&
    nextPath.startsWith("/") &&
    !nextPath.startsWith("//") &&
    !nextPath.startsWith("/login") &&
    canAccessPath(role, nextPath)
  ) {
    return nextPath;
  }
  return getHomeForRole(role);
}

export function LoginForm({ showDemoCredentials, nextPath }: LoginFormProps) {
  const { platformName } = usePlatformBranding();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setError(null);

    if (!username.trim() || !password) {
      setError("Preencha o usuário e a senha para entrar.");
      return;
    }

    setLoading(true);

    try {
      const response = await apiRequest<{ user: SessionUser }>(
        "/api/auth/login",
        {
          method: "POST",
          body: { username: username.trim(), password },
        },
      );
      window.location.assign(resolveDestination(response.user.role, nextPath));
    } catch (requestError) {
      if (requestError instanceof ApiClientError) {
        setError(requestError.message);
      } else {
        setError("Não foi possível conectar ao servidor. Tente novamente.");
      }
      setLoading(false);
    }
  }

  function fillDemo(account: DemoAccount) {
    setUsername(account.username);
    setPassword(account.password);
    setError(null);
  }

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[1.08fr_0.92fr]">
      <aside className="relative hidden overflow-hidden bg-zinc-950 text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-[0.07]" />
        <div className="pointer-events-none absolute -left-32 top-1/4 h-[420px] w-[420px] rounded-full bg-primary/30 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-24 -right-20 h-[380px] w-[380px] rounded-full bg-amber-500/20 blur-[100px]" />

        <div className="relative z-10">
          <Brand href="/login" inverted />
        </div>

        <div className="relative z-10 max-w-xl py-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            Sincronizado em tempo real
          </span>

          <h2 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight text-balance xl:text-5xl">
            Sua operação de vendas{" "}
            <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
              fluindo no ritmo certo.
            </span>
          </h2>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-white/65 xl:text-lg">
            Comandas, cozinha e caixa conectados no mesmo instante. Menos
            espera, menos ruído e mais controle sobre cada pedido.
          </p>

          <div className="mt-9 space-y-4">
            {HIGHLIGHTS.map((item) => (
              <div key={item.title} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-amber-300">
                  <item.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/55">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 max-w-md rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl backdrop-blur-xl">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
                Comanda
              </p>
              <p className="mt-1 text-3xl font-bold tracking-tight">#042</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-200">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Em preparo
            </span>
          </div>
          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-white/80">
                2× X-Burger{" "}
                <span className="text-white/40">· sem cebola</span>
              </span>
              <span className="shrink-0 font-medium text-white/90">
                R$ 49,80
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-white/80">1× Suco de Laranja</span>
              <span className="shrink-0 font-medium text-white/90">
                R$ 11,90
              </span>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
            <span className="text-sm text-white/55">Total da comanda</span>
            <span className="text-xl font-bold text-amber-300">R$ 61,70</span>
          </div>
        </div>
      </aside>

      <main className="relative flex min-h-dvh flex-col">
        <div className="pointer-events-none absolute inset-0 bg-dots-pattern opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_55%)]" />

        <div className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-8">
          <Brand href="/login" className="lg:hidden" />
          <span className="hidden text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground lg:block">
            Acesso interno
          </span>
          <ThemeToggle />
        </div>

        <div className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 sm:px-8">
          <div className="w-full max-w-md animate-fade-up rounded-3xl border bg-card/90 p-6 shadow-soft backdrop-blur-sm sm:p-8">
            <div className="mb-7">
              <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Lock className="h-5 w-5" />
              </span>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Bem-vindo de volta
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Entre com seu usuário e senha para acessar o sistema de
                comandas.
              </p>
            </div>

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

              <div className="space-y-2">
                <Label htmlFor="username">Usuário</Label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="username"
                    name="username"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus
                    placeholder="Digite seu usuário"
                    className="h-12 rounded-xl pl-10 text-base sm:text-sm"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Digite sua senha"
                    className="h-12 rounded-xl pl-10 pr-11 text-base sm:text-sm"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                size="xl"
                className="w-full text-base"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Entrando...
                  </>
                ) : (
                  <>
                    <LogIn />
                    Entrar no sistema
                  </>
                )}
              </Button>
            </form>

            {showDemoCredentials && (
              <div className="mt-7 border-t pt-6">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Acessos de demonstração
                  </p>
                  <span className="text-[11px] text-muted-foreground">
                    Toque para preencher
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.role}
                      type="button"
                      disabled={loading}
                      onClick={() => fillDemo(account)}
                      className={cn(
                        "group flex items-center gap-2.5 rounded-xl border bg-background/60 px-3 py-2.5 text-left transition-all hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                      )}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground transition-colors group-hover:bg-primary/10 group-hover:text-primary">
                        <account.icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-xs font-semibold text-foreground">
                          {account.label}
                        </span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          @{account.username}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <footer className="relative z-10 px-5 pb-6 text-center text-xs text-muted-foreground">
          {platformName} · Sistema interno de comandas em tempo real
        </footer>
      </main>
    </div>
  );
}
