"use client";

import {
  BarChart3,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  Megaphone,
  MessageCircle,
  Package,
  Store,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useRealtime } from "@/hooks/use-realtime";
import type { NavIcon } from "@/lib/permissions";
import { cn } from "@/lib/utils";

export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  LayoutDashboard,
  ClipboardList,
  ChefHat,
  Wallet,
  Package,
  Store,
  Megaphone,
  MessageCircle,
  BarChart3,
  Users,
};

interface ConnectionStatusProps {
  className?: string;
  hideLabel?: boolean;
}

export function ConnectionStatus({
  className,
  hideLabel = false,
}: ConnectionStatusProps) {
  const { connected } = useRealtime();

  if (connected) {
    return (
      <div
        className={cn(
          "flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400",
          className,
        )}
        title="Atualizações em tempo real conectadas"
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        {!hideLabel && <span>Tempo real</span>}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400",
        className,
      )}
      title="Reconectando as atualizações em tempo real"
    >
      <WifiOff className="h-3.5 w-3.5 animate-pulse" />
      {!hideLabel && <span>Reconectando...</span>}
    </div>
  );
}

interface ConnectionCardProps {
  className?: string;
}

export function ConnectionCard({ className }: ConnectionCardProps) {
  const { connected } = useRealtime();

  return (
    <div
      className={cn(
        "rounded-2xl border border-sidebar-border bg-sidebar-accent/50 p-3.5",
        className,
      )}
    >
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
            {connected ? "Tempo real ativo" : "Reconectando..."}
          </p>
          <p className="mt-0.5 text-[11px] leading-tight text-sidebar-muted">
            {connected
              ? "Todas as telas estão sincronizadas."
              : "Tentando restabelecer a conexão."}
          </p>
        </div>
      </div>
    </div>
  );
}
