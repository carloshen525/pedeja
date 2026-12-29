export type CompanyStatusValue = "ACTIVE" | "BLOCKED";

export type SubscriptionStatusValue =
  | "ACTIVE"
  | "TRIAL"
  | "SUSPENDED"
  | "EXPIRED"
  | "CANCELED";

export const COMPANY_STATUS_LABELS: Record<CompanyStatusValue, string> = {
  ACTIVE: "Ativa",
  BLOCKED: "Bloqueada",
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatusValue, string> = {
  ACTIVE: "Ativa",
  TRIAL: "Em teste",
  SUSPENDED: "Suspensa",
  EXPIRED: "Vencida",
  CANCELED: "Cancelada",
};

export interface CompanyAccessInput {
  status: string;
  subscriptionStatus: string;
  subscriptionEndDate: Date | null;
}

export function getCompanyBlockReason(
  company: CompanyAccessInput,
  now: Date = new Date(),
): string | null {
  if (company.status === "BLOCKED") {
    return "Esta empresa está bloqueada. Entre em contato com o suporte do PedeJá.";
  }

  if (
    company.subscriptionStatus === "SUSPENDED" ||
    company.subscriptionStatus === "EXPIRED" ||
    company.subscriptionStatus === "CANCELED"
  ) {
    return "A assinatura desta empresa não está ativa. Entre em contato com o suporte do PedeJá.";
  }

  if (
    company.subscriptionEndDate &&
    company.subscriptionEndDate.getTime() < now.getTime()
  ) {
    return "A assinatura desta empresa está vencida. Entre em contato com o suporte do PedeJá.";
  }

  return null;
}

export function isCompanyAccessAllowed(
  company: CompanyAccessInput,
  now: Date = new Date(),
): boolean {
  return getCompanyBlockReason(company, now) === null;
}
