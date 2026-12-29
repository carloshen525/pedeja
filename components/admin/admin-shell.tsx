"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ChevronDown,
  CreditCard,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
  X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAdminRealtime } from "@/hooks/use-admin-realtime";
import { ADMIN_NAV_ITEMS, type AdminNavIcon } from "@/lib/admin";
import { cn, initials } from "@/lib/utils";
import { adminAuthService } from "@/services/admin.service";
import type { AdminSessionUser } from "@/types/admin";

const ADMIN_ICONS: Record<AdminNavIcon, LucideIcon> = {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  ScrollText,
  Settings,
};

interface AdminShellProps {
  admin: AdminSessionUser;
  children: ReactNode;
}

function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getAdminPageTitle(pathname: string): string {
  if (pathname === "/admin") return "Painel Master";
  const item = ADMIN_NAV_ITEMS.find((navItem) =>
    isNavActive(pathname, navItem.href),
  );
  return item?.label ?? "Painel Master";
}

function AdminConnectionStatus({ compact = false }: { compact?: boolean }) {
  const { connected } = useAdminRealtime();
  return (
    <div
      className={cn(
        "flex items-center gap-2 text-xs font-semibold",
        connected
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-amber-600 dark:text-amber-400",
      )}
    >
      {connected ? (
        <>
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          {!compact && <span>Tempo real</span>}
        </>
      ) : (
        <>
          <WifiOff className="h-3.5 w-3.5 animate-pulse" />
          {!compact && <span>Reconectando...</span>}
        </>
      )}
    </div>
  );
}

function AdminNavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2 scrollbar-thin">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = ADMIN_ICONS[item.icon];
        const active = isNavActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200",
              active
                ? "bg-sidebar-accent font-semibold text-primary shadow-sm"
                : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            )}
          >
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                active
                  ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                  : "group-hover:bg-sidebar-accent",
              )}
            >
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate leading-tight">{item.label}</span>
              <span
                className={cn(
                  "truncate text-[11px] font-normal leading-tight",
                  active ? "text-primary/70" : "text-sidebar-muted/80",
                )}
              >
                {item.description}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

function AdminSidebarFooter() {
  const { connected } = useAdminRealtime();
  return (
    <div className="shrink-0 p-4">
      <div className="rounded-2xl border border-sidebar-border bg-sidebar-accent/50 p-3.5">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-xl",
              connected
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-amber-500/15 text-amber-600 dark:text-amber-400",
            )}
          >
            {connected ? (
              <Wifi className="h-4 w-4" />
            ) : (
              <WifiOff className="h-4 w-4 animate-pulse" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-sidebar-foreground">
              {connected ? "Painel sincronizado" : "Reconectando..."}
            </p>
            <p className="mt-0.5 text-[11px] leading-tight text-sidebar-muted">
              Atividade das empresas em tempo real.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminShell({ admin, children }: AdminShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const title = getAdminPageTitle(pathname);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await adminAuthService.logout();
      window.location.assign("/admin/login");
    } catch {
      setLoggingOut(false);
      toast.error("Não foi possível sair do painel. Tente novamente.");
    }
  }

  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
        <div className="flex h-16 shrink-0 items-center px-5">
          <Brand href="/admin/dashboard" tagline="Painel Master" />
        </div>

        <div className="mx-3 mb-2 flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              Acesso Master
            </p>
            <p className="truncate text-xs font-semibold text-sidebar-foreground">
              Administração da plataforma
            </p>
          </div>
        </div>

        <div className="px-6 pb-2 pt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-muted">
          Plataforma
        </div>

        <AdminNavLinks pathname={pathname} />
        <AdminSidebarFooter />
      </aside>

      <div className="flex min-h-dvh flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-xl sm:gap-3 sm:px-6">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 lg:hidden"
            aria-label="Abrir menu administrativo"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="flex min-w-0 flex-1 items-center gap-3">
            <h1 className="truncate text-base font-bold tracking-tight sm:text-lg">
              {title}
            </h1>
            <span className="hidden rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary sm:inline-flex">
              Master
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
            <AdminConnectionStatus />
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-11 gap-2.5 rounded-2xl px-2 pr-2.5 hover:bg-muted sm:pr-3"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-xs font-bold text-white shadow-sm">
                    {initials(admin.name)}
                  </span>
                  <span className="hidden min-w-0 flex-col items-start md:flex">
                    <span className="max-w-[140px] truncate text-sm font-semibold leading-tight text-foreground">
                      {admin.name}
                    </span>
                    <span className="text-[11px] font-medium leading-tight text-muted-foreground">
                      Super Admin
                    </span>
                  </span>
                  <ChevronDown className="hidden h-4 w-4 text-muted-foreground md:block" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex items-center gap-3 py-1">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-sm font-bold text-white">
                      {initials(admin.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {admin.name}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {admin.email}
                      </p>
                    </div>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                  disabled={loggingOut}
                  onSelect={(event) => {
                    event.preventDefault();
                    void handleLogout();
                  }}
                >
                  {loggingOut ? <Loader2 className="animate-spin" /> : <LogOut />}
                  {loggingOut ? "Saindo..." : "Sair do painel master"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex flex-1 flex-col">{children}</main>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-[86%] max-w-[320px] gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Menu administrativo</SheetTitle>
          <SheetDescription className="sr-only">
            Navegue entre as telas do Painel Master.
          </SheetDescription>

          <div className="flex h-16 shrink-0 items-center justify-between border-b border-sidebar-border px-5">
            <Brand
              href="/admin/dashboard"
              tagline="Painel Master"
              onClick={() => setMobileOpen(false)}
            />
            <SheetClose asChild>
              <Button
                variant="ghost"
                size="icon"
                className="text-sidebar-muted hover:bg-sidebar-accent hover:text-sidebar-foreground"
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </Button>
            </SheetClose>
          </div>

          <div className="flex items-center justify-between px-5 pb-1 pt-4">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-muted">
              Plataforma
            </span>
            <AdminConnectionStatus />
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin">
            <AdminNavLinks
              pathname={pathname}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>

          <div className="shrink-0 border-t border-sidebar-border p-4">
            <div className="mb-3 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-sm font-bold text-white">
                {initials(admin.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{admin.name}</p>
                <p className="truncate text-xs text-sidebar-muted">{admin.email}</p>
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
            >
              {loggingOut ? <Loader2 className="animate-spin" /> : <LogOut />}
              {loggingOut ? "Saindo..." : "Sair do painel master"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
