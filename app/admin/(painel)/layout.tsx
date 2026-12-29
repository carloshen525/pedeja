import { AdminRealtimeProvider } from "@/components/admin/admin-realtime-provider";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminPage } from "@/lib/auth";
import type { AdminSessionUser } from "@/types/admin";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdminPage();
  const adminUser: AdminSessionUser = {
    id: admin.id,
    name: admin.name,
    username: admin.username,
    email: admin.email,
    role: "SUPER_ADMIN",
  };

  return (
    <AdminRealtimeProvider>
      <AdminShell admin={adminUser}>{children}</AdminShell>
    </AdminRealtimeProvider>
  );
}
