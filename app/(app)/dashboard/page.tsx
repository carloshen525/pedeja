import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { requirePageRole } from "@/lib/auth";
import { getDashboard } from "@/services/server/dashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await requirePageRole(["ADMIN", "ATTENDANT", "CASHIER"]);
  const dashboard = await getDashboard(user.companyId);
  return <DashboardView initialDashboard={dashboard} />;
}
