"use client";

import { useState } from "react";
import { ChevronDown, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSession } from "@/hooks/use-session";
import { ROLE_LABELS } from "@/lib/permissions";
import { cn, initials } from "@/lib/utils";
import { apiRequest } from "@/services/api-client";

interface UserMenuProps {
  className?: string;
}

export function UserMenu({ className }: UserMenuProps) {
  const session = useSession();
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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className={cn(
            "h-11 gap-2.5 rounded-2xl px-2 pr-2.5 hover:bg-muted sm:pr-3",
            className,
          )}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-xs font-bold text-white shadow-sm">
            {initials(session.name)}
          </span>
          <span className="hidden min-w-0 flex-col items-start md:flex">
            <span className="max-w-[140px] truncate text-sm font-semibold leading-tight text-foreground">
              {session.name}
            </span>
            <span className="text-[11px] font-medium leading-tight text-muted-foreground">
              {ROLE_LABELS[session.role]}
            </span>
          </span>
          <ChevronDown className="hidden h-4 w-4 text-muted-foreground md:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <div className="flex items-center gap-3 py-1">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-sm font-bold text-white">
              {initials(session.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {session.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                @{session.username} · {ROLE_LABELS[session.role]}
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
          {loggingOut ? (
            <Loader2 className="animate-spin" />
          ) : (
            <LogOut />
          )}
          {loggingOut ? "Saindo..." : "Sair do sistema"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
