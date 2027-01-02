import type { Metadata } from "next";
import { ContactsView } from "@/components/marketing/contacts-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Base de clientes — Marketing Inteligente",
};

export default async function ContactsPage() {
  await requirePageRole(["ADMIN"]);
  return <ContactsView />;
}
