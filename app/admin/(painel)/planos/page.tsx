import type { Metadata } from "next";
import { AdminPlansView } from "@/components/admin/plans-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Planos",
};

export default function AdminPlansPage() {
  return <AdminPlansView />;
}
