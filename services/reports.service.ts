import { apiRequest } from "@/services/api-client";
import type { DashboardDTO } from "@/types/dashboard";
import type { ReportDTO, ReportFilters } from "@/types/reports";

export const dashboardService = {
  async get(): Promise<DashboardDTO> {
    const response = await apiRequest<{ dashboard: DashboardDTO }>(
      "/api/dashboard",
    );
    return response.dashboard;
  },
};

export const reportsService = {
  async get(filters: ReportFilters = {}): Promise<ReportDTO> {
    const params = new URLSearchParams();
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    const query = params.toString();
    const response = await apiRequest<{ report: ReportDTO }>(
      `/api/reports${query ? `?${query}` : ""}`,
    );
    return response.report;
  },
};
