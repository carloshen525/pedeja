import { apiRequest } from "@/services/api-client";
import type {
  AdminCompanyDTO,
  AdminCompanyDetailDTO,
  AdminDashboardDTO,
  AdminSessionUser,
  AdminSettingsDTO,
  AdminUserDTO,
  AuditLogDTO,
  CompanyOptionDTO,
  PaginationDTO,
  PlanDTO,
} from "@/types/admin";
import type { TenantRole } from "@/lib/permissions";

export interface AdminListResponse<T> {
  items: T[];
  pagination: PaginationDTO;
}

type QueryValue = string | number | boolean | null | undefined;

function buildQuery(params: object): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params) as Array<[string, QueryValue]>) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export interface CompanyListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: "ALL" | "ACTIVE" | "BLOCKED";
  planId?: string;
}

export interface AdminUserListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  companyId?: string;
  role?: string;
  status?: "ALL" | "ACTIVE" | "INACTIVE";
}

export interface AuditLogListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  action?: string;
  companyId?: string;
}

export interface CreateCompanyPayload {
  name: string;
  responsibleName: string;
  email: string;
  phone?: string | null;
  planId: string;
  status: "ACTIVE" | "BLOCKED";
  subscriptionStatus: "ACTIVE" | "TRIAL" | "SUSPENDED" | "EXPIRED" | "CANCELED";
  subscriptionStartDate?: string | null;
  subscriptionEndDate?: string | null;
  adminUsername: string;
  adminEmail: string;
  adminPassword: string;
}

export type UpdateCompanyPayload = Partial<
  Omit<CreateCompanyPayload, "adminUsername" | "adminEmail" | "adminPassword">
> & {
  removeLogo?: boolean;
};

function buildCompanyFormData(
  input: Record<string, unknown>,
  logoFile?: File | null,
): FormData {
  const formData = new FormData();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "boolean") {
      if (value) formData.append(key, "true");
      continue;
    }
    formData.append(key, String(value));
  }
  if (logoFile) formData.append("logo", logoFile);
  return formData;
}

export interface PlanPayload {
  name: string;
  description?: string | null;
  monthlyPrice: number;
  maxUsers?: number | null;
  maxProducts?: number | null;
  features?: string[];
  active?: boolean;
}

export interface SettingsPayload {
  platformName: string;
  primaryColor: string;
  accentColor: string;
  generalInfo?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  removeLogo?: boolean;
}

export interface UpdateAdminUserPayload {
  name?: string;
  email?: string | null;
  role?: TenantRole;
  active?: boolean;
  password?: string;
}

export const adminAuthService = {
  async login(email: string, password: string): Promise<AdminSessionUser> {
    const response = await apiRequest<{ user: AdminSessionUser }>(
      "/api/admin/auth/login",
      { method: "POST", body: { email, password } },
    );
    return response.user;
  },
  async logout(): Promise<void> {
    await apiRequest("/api/admin/auth/logout", { method: "POST" });
  },
  async me(): Promise<AdminSessionUser> {
    const response = await apiRequest<{ user: AdminSessionUser }>(
      "/api/admin/auth/me",
    );
    return response.user;
  },
};

export const adminService = {
  async dashboard(): Promise<AdminDashboardDTO> {
    const response = await apiRequest<{ dashboard: AdminDashboardDTO }>(
      "/api/admin/dashboard",
    );
    return response.dashboard;
  },

  companies: {
    list(params: CompanyListParams = {}): Promise<AdminListResponse<AdminCompanyDTO>> {
      return apiRequest<AdminListResponse<AdminCompanyDTO>>(
        `/api/admin/companies${buildQuery(params)}`,
      );
    },
    async get(id: string): Promise<AdminCompanyDetailDTO> {
      const response = await apiRequest<{ company: AdminCompanyDetailDTO }>(
        `/api/admin/companies/${id}`,
      );
      return response.company;
    },
    async create(
      input: CreateCompanyPayload,
      options: { logoFile?: File | null } = {},
    ): Promise<AdminCompanyDTO> {
      const response = await apiRequest<{ company: AdminCompanyDTO }>(
        "/api/admin/companies",
        {
          method: "POST",
          body: buildCompanyFormData(
            input as unknown as Record<string, unknown>,
            options.logoFile,
          ),
        },
      );
      return response.company;
    },
    async update(
      id: string,
      input: UpdateCompanyPayload,
      options: { logoFile?: File | null } = {},
    ): Promise<AdminCompanyDTO> {
      const response = await apiRequest<{ company: AdminCompanyDTO }>(
        `/api/admin/companies/${id}`,
        {
          method: "PATCH",
          body: buildCompanyFormData(
            input as unknown as Record<string, unknown>,
            options.logoFile,
          ),
        },
      );
      return response.company;
    },
    async options(): Promise<CompanyOptionDTO[]> {
      const response = await apiRequest<{ companies: CompanyOptionDTO[] }>(
        "/api/admin/companies/options",
      );
      return response.companies;
    },
    async impersonate(id: string): Promise<{ redirectTo: string }> {
      return apiRequest<{ redirectTo: string }>(
        `/api/admin/companies/${id}/impersonate`,
        { method: "POST" },
      );
    },
  },

  users: {
    list(
      params: AdminUserListParams = {},
    ): Promise<AdminListResponse<AdminUserDTO>> {
      return apiRequest<AdminListResponse<AdminUserDTO>>(
        `/api/admin/users${buildQuery(params)}`,
      );
    },
    async update(
      id: string,
      input: UpdateAdminUserPayload,
    ): Promise<AdminUserDTO> {
      const response = await apiRequest<{ user: AdminUserDTO }>(
        `/api/admin/users/${id}`,
        { method: "PATCH", body: input },
      );
      return response.user;
    },
  },

  plans: {
    async list(): Promise<PlanDTO[]> {
      const response = await apiRequest<{ plans: PlanDTO[] }>("/api/admin/plans");
      return response.plans;
    },
    async create(input: PlanPayload): Promise<PlanDTO> {
      const response = await apiRequest<{ plan: PlanDTO }>("/api/admin/plans", {
        method: "POST",
        body: input,
      });
      return response.plan;
    },
    async update(id: string, input: Partial<PlanPayload>): Promise<PlanDTO> {
      const response = await apiRequest<{ plan: PlanDTO }>(
        `/api/admin/plans/${id}`,
        { method: "PATCH", body: input },
      );
      return response.plan;
    },
  },

  logs: {
    list(params: AuditLogListParams = {}): Promise<AdminListResponse<AuditLogDTO>> {
      return apiRequest<AdminListResponse<AuditLogDTO>>(
        `/api/admin/audit-logs${buildQuery(params)}`,
      );
    },
  },

  settings: {
    async get(): Promise<AdminSettingsDTO> {
      const response = await apiRequest<{ settings: AdminSettingsDTO }>(
        "/api/admin/settings",
      );
      return response.settings;
    },
    async update(
      input: SettingsPayload,
      options: { logoFile?: File | null } = {},
    ): Promise<AdminSettingsDTO> {
      const formData = new FormData();
      if (input.platformName !== undefined) formData.append("platformName", input.platformName);
      if (input.primaryColor !== undefined) formData.append("primaryColor", input.primaryColor);
      if (input.accentColor !== undefined) formData.append("accentColor", input.accentColor);
      formData.append("generalInfo", input.generalInfo ?? "");
      formData.append("supportEmail", input.supportEmail ?? "");
      formData.append("supportPhone", input.supportPhone ?? "");
      if (input.removeLogo) formData.append("removeLogo", "true");
      if (options.logoFile) formData.append("logo", options.logoFile);

      const response = await apiRequest<{ settings: AdminSettingsDTO }>(
        "/api/admin/settings",
        { method: "PATCH", body: formData },
      );
      return response.settings;
    },
  },

  async exitImpersonation(): Promise<{ redirectTo: string }> {
    return apiRequest<{ redirectTo: string }>("/api/admin/impersonation/exit", {
      method: "POST",
    });
  },
};
