"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Building2,
  CircleAlert,
  CreditCard,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ScrollText,
  ShieldCheck,
  UserRoundCog,
  type LucideIcon,
} from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePlatformBranding } from "@/hooks/use-platform-branding";
import { ApiClientError } from "@/services/api-client";
import { adminAuthService } from "@/services/admin.service";

interface AdminLoginFormProps {
  showDemoCredentials: boolean;
  nextPath?: string;
}

const FEATURES: Array<{ icon: LucideIcon; title: string; description: string }> = [
  {
    icon: Building2,
    title: "Gestão de empresas",
    description: "Cadastre clientes, controle planos, assinaturas e status de acesso.",
  },
  {
    icon: UserRoundCog,
    title: "Suporte sem atrito",
    description: "Entre temporariamente no ambiente da empresa com auditoria e retorno em um clique.",
  },
  {
    icon: CreditCard,
    title: "Planos e limites",
    description: "Defina limites de usuários e produtos e prepare a plataforma para cobrança.",
  },
  {
    icon: ScrollText,
    title: "Auditoria completa",
    description: "Acompanhe logins, alterações e acessos administrativos em tempo real.",
  },
];

function resolveAdminDestination(nextPath?: string): string {
  if (
    nextPath &&
    nextPath.startsWith("/admin") &&
    !nextPath.startsWith("//") &&
    !nextPath.startsWith("/admin/login")
  ) {
    return nextPath;
  }
  return "/admin/dashboard";
}

export function AdminLoginForm({
  showDemoCredentials,
  nextPath,
}: AdminLoginFormProps) {
  const { platformName } = usePlatformBranding();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setError(null);
    if (!email.trim() || !password) {
      setError("Preencha o email e a senha para entrar no painel.");
      return;
    }

    setLoading(true);
    try {
      await adminAuthService.login(email.trim(), password);
      window.location.assign(resolveAdminDestination(nextPath));
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : "Não foi possível conectar ao servidor. Tente novamente.",
      );
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[1.08fr_0.92fr]">
      <aside className="relative hidden overflow-hidden bg-zinc-950 text-white lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-[0.07]" />
        <div className="pointer-events-none absolute -left-32 top-1/4 h-[420px] w-[420px] rounded-full bg-primary/30 blur-[110px]" />
        <div className="pointer-events-none absolute -bottom-24 -right-20 h-[380px] w-[380px] rounded-full bg-amber-500/20 blur-[100px]" />

        <div className="relative z-10">
          <Brand href="/admin/login" inverted tagline="Painel Master" />
        </div>

        <div className="relative z-10 max-w-xl py-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-400/10 px-3.5 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5" />
            Área exclusiva do proprietário da plataforma
          </span>

          <h2 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight text-balance xl:text-5xl">
            Controle total da sua{" "}
            <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
              plataforma SaaS.
            </span>
          </h2>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-white/65 xl:text-lg">
            Administre todos os estabelecimentos cadastrados, acompanhe o uso,
            gerencie planos e preste suporte em um único lugar.
          </p>

          <div className="mt-9 grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-amber-300">
                  <feature.icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{feature.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-white/55">
                    {feature.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-xs text-white/60 backdrop-blur">
          <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400" />
          <p>
            Clientes e funcionários das empresas nunca têm acesso a esta área.
            Sessões administrativas são separadas e auditadas.
          </p>
        </div>
      </aside>

      <main className="relative flex min-h-dvh flex-col">
        <div className="pointer-events-none absolute inset-0 bg-dots-pattern opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_55%)]" />

        <div className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-8">
          <Brand href="/admin/login" className="lg:hidden" tagline="Painel Master" />
          <span className="hidden text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground lg:block">
            Acesso Master
          </span>
          <ThemeToggle />
        </div>

        <div className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10 sm:px-8">
          <div className="w-full max-w-md animate-fade-up rounded-3xl border bg-card/90 p-6 shadow-soft backdrop-blur-sm sm:p-8">
            <div className="mb-7">
              <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Painel Master
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Entre com seu email e senha de administrador da plataforma.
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
                <Label htmlFor="admin-email">Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus
                    placeholder="voce@plataforma.com"
                    className="h-12 rounded-xl pl-10 text-base sm:text-sm"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="admin-password">Senha</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="admin-password"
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

              <Button type="submit" size="xl" className="w-full text-base" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Entrando...
                  </>
                ) : (
                  <>
                    <LogIn />
                    Entrar no Painel Master
                  </>
                )}
              </Button>
            </form>

            {showDemoCredentials && (
              <div className="mt-6 rounded-2xl border bg-muted/40 p-3.5">
                <p className="text-xs font-semibold text-foreground">
                  Acesso de demonstração do proprietário
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Email: <span className="font-mono text-foreground">master@pedeja.com</span>
                  <br />
                  Senha: <span className="font-mono text-foreground">master123</span>
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  disabled={loading}
                  onClick={() => {
                    setEmail("master@pedeja.com");
                    setPassword("master123");
                    setError(null);
                  }}
                >
                  Preencher automaticamente
                </Button>
              </div>
            )}

            <div className="mt-6 border-t pt-5 text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
              >
                <Building2 className="h-3.5 w-3.5" />
                Sou cliente e quero acessar meu estabelecimento
              </Link>
            </div>
          </div>
        </div>

        <footer className="relative z-10 px-5 pb-6 text-center text-xs text-muted-foreground">
          {platformName} · Painel Administrativo Master
        </footer>
      </main>
    </div>
  );
}
