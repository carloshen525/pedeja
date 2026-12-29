import type { Metadata } from "next";
import { ReportsView } from "@/components/reports/reports-view";
import { requirePageRole } from "@/lib/auth";
import { formatDateKey } from "@/lib/dates";
import { getReport, resolveReportRange } from "@/services/server/reports";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Relatórios",
};

export default async function ReportsPage() {
  const user = await requirePageRole(["ADMIN"]);
  const range = resolveReportRange();
  const report = await getReport(user.companyId, range);

  return (
    <ReportsView
      initialFrom={formatDateKey(range.from)}
      initialTo={formatDateKey(range.to)}
      initialReport={report}
      initialUpdatedAt={new Date().toISOString()}
    />
  );
}
