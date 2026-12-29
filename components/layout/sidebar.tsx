"use client";

import { usePathname } from "next/navigation";
import { Building2 } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import {
  ConnectionCard,
  NAV_ICONS,
} from "@/components/layout/connection-status";
import { useSession } from "@/hooks/use-session";
import { getNavItemsForRole } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import Link from "next/link";

export function Sidebar() {
  const pathname = usePathname();
  const session = useSession();
  const items = getNavItemsForRole(session.role);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Brand href="/" />
      </div>

      {session.companyName && (
        <div className="mx-3 mb-1 flex items-center gap-2 rounded-xl border border-sidebar-border bg-sidebar-accent/40 px-3 py-2">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate text-xs font-semibold text-sidebar-foreground">
            {session.companyName}
          </span>
        </div>
      )}

      <div className="px-6 pb-2 pt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-sidebar-muted">
        Menu principal
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4 scrollbar-thin">
        {items.map((item) => {
          const Icon = NAV_ICONS[item.icon];
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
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
                    : "bg-transparent text-current group-hover:bg-sidebar-accent",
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

      <div className="shrink-0 p-4">
        <ConnectionCard />
      </div>
    </aside>
  );
}
