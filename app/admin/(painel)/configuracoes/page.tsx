import type { Metadata } from "next";
import { AdminSettingsView } from "@/components/admin/settings-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Configurações",
};

export default function AdminSettingsPage() {
  return <AdminSettingsView />;
}
