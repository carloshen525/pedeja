import type { Metadata } from "next";
import { AdminUsersView } from "@/components/admin/admin-users-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Usuários",
};

interface AdminUsersPageProps {
  searchParams: Promise<{ companyId?: string | string[] }>;
}

export default async function AdminUsersPage({ searchParams }: AdminUsersPageProps) {
  const params = await searchParams;
  const initialCompanyId =
    typeof params.companyId === "string" ? params.companyId : undefined;
  return <AdminUsersView initialCompanyId={initialCompanyId} />;
}
