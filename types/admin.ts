import type { CompanyStatusValue, SubscriptionStatusValue } from "@/lib/company";
import type { TenantRole } from "@/lib/permissions";
import type { OrderStatus } from "@/types/order";

export interface PaginationDTO {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AdminSessionUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: "SUPER_ADMIN";
}

export interface PlanDTO {
  id: string;
  name: string;
  description: string | null;
  monthlyPrice: number;
  maxUsers: number | null;
  maxProducts: number | null;
  features: string[];
  active: boolean;
  companiesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCompanyDTO {
  id: string;
  name: string;
  logoUrl: string | null;
  responsibleName: string;
  email: string;
  phone: string | null;
  plan: { id: string; name: string } | null;
  status: CompanyStatusValue;
  subscriptionStatus: SubscriptionStatusValue;
  subscriptionStartDate: string | null;
  subscriptionEndDate: string | null;
  lastAccessAt: string | null;
  createdAt: string;
  updatedAt: string;
  counts: {
    users: number;
    products: number;
    orders: number;
  };
}

export interface AdminUserDTO {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: TenantRole;
  active: boolean;
  lastAccessAt: string | null;
  createdAt: string;
  company: { id: string; name: string } | null;
}

export interface AdminCompanyUserDTO {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: TenantRole;
  active: boolean;
  lastAccessAt: string | null;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  companyId: string | null;
  companyName: string | null;
  actorUserId: string | null;
  actorName: string;
  actorEmail: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  description: string | null;
  createdAt: string;
}

export interface AdminCompanyDetailDTO extends AdminCompanyDTO {
  revenueClosed: number;
  users: AdminCompanyUserDTO[];
  recentOrders: Array<{
    id: string;
    number: number;
    customerName: string | null;
    tableNumber: string | null;
    status: OrderStatus;
    total: number;
    createdAt: string;
  }>;
  recentLogs: AuditLogDTO[];
}

export interface CompanyOptionDTO {
  id: string;
  name: string;
  status: CompanyStatusValue;
}

export interface AdminDashboardDTO {
  totals: {
    companies: number;
    activeCompanies: number;
    blockedCompanies: number;
    users: number;
    products: number;
    orders: number;
    ordersWithItems: number;
    revenue: number;
    plans: number;
  };
  charts: {
    companyGrowth: Array<{ month: string; label: string; companies: number }>;
    ordersByDay: Array<{
      date: string;
      label: string;
      orders: number;
      revenue: number;
    }>;
    topCompanies: Array<{
      companyId: string;
      name: string;
      orders: number;
      revenue: number;
      users: number;
    }>;
    activity: Array<{
      date: string;
      label: string;
      orders: number;
      companies: number;
      users: number;
    }>;
  };
  recentActivity: AuditLogDTO[];
  generatedAt: string;
}

export interface AdminSettingsDTO {
  platformName: string;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  generalInfo: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  updatedAt: string;
}

export interface PublicBrandingDTO {
  platformName: string;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  generalInfo: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
}
