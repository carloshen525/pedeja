"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Brain,
  History,
  LayoutDashboard,
  Megaphone,
  MessageCircle,
  PieChart,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/marketing", label: "Visão geral", icon: LayoutDashboard, exact: true },
  { href: "/marketing/campanhas", label: "Campanhas", icon: Megaphone, exact: false },
  { href: "/marketing/contatos", label: "Base de clientes", icon: Users, exact: false },
  { href: "/marketing/comparacao", label: "Comparação", icon: PieChart, exact: false },
  { href: "/marketing/relatorios", label: "Relatórios", icon: BarChart3, exact: false },
  { href: "/marketing/historico", label: "Histórico", icon: History, exact: false },
  { href: "/marketing/analytics", label: "Analytics", icon: Brain, exact: false },
  { href: "/configuracoes/whatsapp", label: "WhatsApp", icon: MessageCircle, exact: false },
];

export function MarketingTabs() {
  const pathname = usePathname();

  return (
    <div className="mb-6 flex gap-1.5 overflow-x-auto rounded-2xl border bg-card/70 p-1.5 shadow-sm scrollbar-none">
      {TABS.map((tab) => {
        const active = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
