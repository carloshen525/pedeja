import type { Metadata } from "next";
import { CashierView } from "@/components/cashier/cashier-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Caixa",
};

export default async function CashierPage() {
  await requirePageRole(["ADMIN", "CASHIER"]);
  return <CashierView />;
}
