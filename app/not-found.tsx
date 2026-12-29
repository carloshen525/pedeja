import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10 text-primary">
        <Search className="h-7 w-7" />
      </div>
      <p className="mt-6 text-sm font-bold uppercase tracking-[0.2em] text-primary">
        Erro 404
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
        Página não encontrada
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground sm:text-base">
        O endereço que você tentou acessar não existe ou foi movido.
      </p>
      <Button asChild size="lg" className="mt-7">
        <Link href="/">Voltar ao início</Link>
      </Button>
    </div>
  );
}
