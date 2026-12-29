import type { Metadata } from "next";
import { OrdersView } from "@/components/orders/orders-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Comandas",
};

interface OrdersPageProps {
  searchParams: Promise<{
    order?: string | string[];
    new?: string | string[];
  }>;
}

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  await requirePageRole(["ADMIN", "ATTENDANT"]);
  const params = await searchParams;

  return (
    <OrdersView
      initialOrderId={typeof params.order === "string" ? params.order : undefined}
      initialNewOrder={params.new === "1"}
    />
  );
}
