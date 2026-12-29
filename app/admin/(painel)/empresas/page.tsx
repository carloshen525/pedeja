import type { Metadata } from "next";
import { AdminCompaniesView } from "@/components/admin/companies-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Empresas",
};

export default function AdminCompaniesPage() {
  return <AdminCompaniesView />;
}
