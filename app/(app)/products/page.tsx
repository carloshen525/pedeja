import type { Metadata } from "next";
import { ProductsView } from "@/components/products/products-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Produtos",
};

export default async function ProductsPage() {
  await requirePageRole(["ADMIN"]);
  return <ProductsView />;
}
