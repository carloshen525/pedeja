"use client";

import { useState } from "react";
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";
import { apiRequest } from "@/services/api-client";

export function ImpersonationBanner() {
  const session = useSession();
  const [loading, setLoading] = useState(false);

  if (!session.impersonating) return null;

  async function handleExit() {
    if (loading) return;
    setLoading(true);
    try {
      const response = await apiRequest<{ redirectTo?: string }>(
        "/api/admin/impersonation/exit",
        { method: "POST" },
      );
      window.location.assign(response.redirectTo ?? "/admin/dashboard");
    } catch {
      setLoading(false);
      toast.error("Não foi possível voltar ao Painel Master. Tente novamente.");
    }
  }

  return (
    <div className="relative z-40 flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-amber-950 dark:bg-amber-500/10 dark:text-amber-200 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 text-xs font-semibold sm:text-sm">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span className="truncate">
          Acesso administrativo — você está no ambiente de{" "}
          <strong>{session.companyName}</strong>
          {session.actorName ? ` como ${session.actorName}` : ""}.
        </span>
      </div>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-8 shrink-0 border-amber-600/40 bg-background/85 text-xs text-foreground hover:bg-background"
        disabled={loading}
        onClick={() => void handleExit()}
      >
        {loading ? <Loader2 className="animate-spin" /> : <ArrowLeft />}
        Voltar ao Painel Master
      </Button>
    </div>
  );
}
