import type { Metadata } from "next";
import { WhatsAppSettingsView } from "@/components/marketing/whatsapp-settings-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Configurações > WhatsApp",
};

export default async function WhatsAppSettingsPage() {
  await requirePageRole(["ADMIN"]);
  return <WhatsAppSettingsView />;
}
