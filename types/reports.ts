import type { PaymentMethod } from "@/types/order";

export interface ReportSummary {
  revenue: number;
  closedOrders: number;
  averageTicket: number;
  itemsSold: number;
}

export interface TopProductReport {
  productId: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  quantity: number;
  revenue: number;
}

export interface DailyRevenuePoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface MonthlyRevenuePoint {
  month: string;
  revenue: number;
  orders: number;
}

export interface PaymentMethodReport {
  method: PaymentMethod;
  total: number;
  count: number;
}

export interface ReportDTO {
  from: string;
  to: string;
  summary: ReportSummary;
  topProducts: TopProductReport[];
  dailyRevenue: DailyRevenuePoint[];
  monthlyRevenue: MonthlyRevenuePoint[];
  paymentMethods: PaymentMethodReport[];
}

export interface ReportFilters {
  from?: string;
  to?: string;
}
