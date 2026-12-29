import type { Metadata } from "next";
import { AdminAuditLogsView } from "@/components/admin/audit-logs-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Logs administrativos",
};

export default function AdminLogsPage() {
  return <AdminAuditLogsView />;
}
