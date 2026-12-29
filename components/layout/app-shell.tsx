"use client";

import type { ReactNode } from "react";
import { Header } from "@/components/layout/header";
import { ImpersonationBanner } from "@/components/layout/impersonation-banner";
import { Sidebar } from "@/components/layout/sidebar";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-dvh bg-background">
      <Sidebar />
      <div className="flex min-h-dvh flex-col lg:pl-64">
        <ImpersonationBanner />
        <Header />
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
