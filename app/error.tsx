"use client";

import { useEffect } from "react";
import { CircleAlert, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error("[app] Erro não tratado:", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-destructive/10 text-destructive">
        <CircleAlert className="h-7 w-7" />
      </div>
      <h1 className="mt-6 text-2xl font-bold tracking-tight sm:text-3xl">
        Algo deu errado
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground sm:text-base">
        Não foi possível carregar esta tela. Tente novamente em alguns
        instantes.
      </p>
      <Button size="lg" className="mt-7" onClick={reset}>
        <RefreshCw />
        Tentar novamente
      </Button>
    </div>
  );
}
