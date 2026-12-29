import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { RealtimeProvider } from "@/components/providers/realtime-provider";
import { SessionProvider } from "@/components/providers/session-provider";
import { getCurrentUser, toSessionUser } from "@/lib/auth";
import { listOrders } from "@/services/server/orders";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const initialOrders = await listOrders(user.companyId, "active");
  const sessionUser = toSessionUser(user);

  return (
    <SessionProvider user={sessionUser}>
      <RealtimeProvider initialOrders={initialOrders}>
        <AppShell>{children}</AppShell>
      </RealtimeProvider>
    </SessionProvider>
  );
}
