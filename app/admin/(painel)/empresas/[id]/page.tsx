import type { Metadata } from "next";
import { CompanyDetailView } from "@/components/admin/company-detail-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Detalhes da empresa",
};

interface CompanyDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminCompanyDetailPage({
  params,
}: CompanyDetailPageProps) {
  const { id } = await params;
  return <CompanyDetailView companyId={id} />;
}
