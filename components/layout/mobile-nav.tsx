"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Loader2, LogOut, X } from "lucide-react";
import { toast } from "sonner";
import { Brand } from "@/components/layout/brand";
import {
  ConnectionStatus,
  NAV_ICONS,
} from "@/components/layout/connection-status";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { useSession } from "@/hooks/use-session";
import {
  getNavItemsForRole,
  ROLE_LABELS,
} from "@/lib/permissions";
import { cn, initials } from "@/lib/utils";
import { apiRequest } from "@/services/api-client";

interface MobileNavProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileNav({ open, onOpenChange }: MobileNavProps) {
  const pathname = usePathname();
  const session = useSession();
  const items = getNavItemsForRole(session.role);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      window.location.assign("/login");
    } catch {
      setLoggingOut(false);
      toast.error("Não foi possível sair. Tente novamente.");
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-[86%] max-w-[320px] gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
      >
        <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
        <SheetDescription className="sr-only">
          Navegue entre as telas permitidas para o seu perfil.
        </SheetDescription>

        <div className="flex h-16 shrink-0 items-center justify-between border-b border-sidebar-border px-5">
          <Brand href="/" onClick={() => onOpenChange(false)} />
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

        {session.companyName && (
          <div className="mx-4 mt-4 flex items-center gap-2 rounded-xl border border-sidebar-border bg-sidebar-accent/40 px-3 py-2">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate text-xs font-semibold text-sidebar-foreground">
              {session.companyName}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-muted">
            Menu principal
          </span>
          <ConnectionStatus />
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2 scrollbar-thin">
          {items.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <SheetClose asChild key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors",
                    active
                      ? "bg-sidebar-accent font-semibold text-primary"
                      : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-sidebar-accent/60",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="leading-tight">{item.label}</span>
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
              </SheetClose>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-sidebar-border p-4">
          <div className="mb-3 flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-sm font-bold text-white">
              {initials(session.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{session.name}</p>
              <p className="truncate text-xs text-sidebar-muted">
                @{session.username} · {ROLE_LABELS[session.role]}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            className="w-full border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
          >
            {loggingOut ? (
              <Loader2 className="animate-spin" />
            ) : (
              <LogOut />
            )}
            {loggingOut ? "Saindo..." : "Sair do sistema"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
