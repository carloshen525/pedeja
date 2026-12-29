import type { Metadata } from "next";
import { KitchenBoard } from "@/components/kitchen/kitchen-board";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cozinha",
};

export default async function KitchenPage() {
  await requirePageRole(["ADMIN", "KITCHEN"]);
  return <KitchenBoard />;
}
