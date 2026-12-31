import type { Metadata } from "next";
import { MenuConfigView } from "@/components/menu/menu-config-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cardápio Digital",
};

export default async function MenuConfigPage() {
  await requirePageRole(["ADMIN"]);
  return <MenuConfigView />;
}
