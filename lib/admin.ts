export type AdminNavIcon =
  | "LayoutDashboard"
  | "Building2"
  | "Users"
  | "CreditCard"
  | "ScrollText"
  | "Settings";

export interface AdminNavItem {
  href: string;
  label: string;
  description: string;
  icon: AdminNavIcon;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    href: "/admin/dashboard",
    label: "Dashboard",
    description: "Visão geral da plataforma",
    icon: "LayoutDashboard",
  },
  {
    href: "/admin/empresas",
    label: "Empresas",
    description: "Clientes e assinaturas",
    icon: "Building2",
  },
  {
    href: "/admin/usuarios",
    label: "Usuários",
    description: "Equipes das empresas",
    icon: "Users",
  },
  {
    href: "/admin/planos",
    label: "Planos",
    description: "Limites e recursos",
    icon: "CreditCard",
  },
  {
    href: "/admin/logs",
    label: "Logs",
    description: "Auditoria administrativa",
    icon: "ScrollText",
  },
  {
    href: "/admin/configuracoes",
    label: "Configurações",
    description: "Marca e informações",
    icon: "Settings",
  },
];

export const AUDIT_ACTIONS = {
  ADMIN_LOGIN: "admin.login",
  ADMIN_LOGOUT: "admin.logout",
  COMPANY_CREATED: "company.created",
  COMPANY_UPDATED: "company.updated",
  COMPANY_STATUS_CHANGED: "company.status_changed",
  COMPANY_IMPERSONATED: "company.impersonated",
  COMPANY_IMPERSONATION_EXITED: "company.impersonation_exited",
  USER_UPDATED: "user.updated",
  PLAN_CREATED: "plan.created",
  PLAN_UPDATED: "plan.updated",
  SETTINGS_UPDATED: "settings.updated",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  [AUDIT_ACTIONS.ADMIN_LOGIN]: "Login administrativo",
  [AUDIT_ACTIONS.ADMIN_LOGOUT]: "Logout administrativo",
  [AUDIT_ACTIONS.COMPANY_CREATED]: "Empresa criada",
  [AUDIT_ACTIONS.COMPANY_UPDATED]: "Empresa atualizada",
  [AUDIT_ACTIONS.COMPANY_STATUS_CHANGED]: "Status da empresa alterado",
  [AUDIT_ACTIONS.COMPANY_IMPERSONATED]: "Entrada como empresa",
  [AUDIT_ACTIONS.COMPANY_IMPERSONATION_EXITED]: "Retorno ao painel master",
  [AUDIT_ACTIONS.USER_UPDATED]: "Usuário atualizado",
  [AUDIT_ACTIONS.PLAN_CREATED]: "Plano criado",
  [AUDIT_ACTIONS.PLAN_UPDATED]: "Plano atualizado",
  [AUDIT_ACTIONS.SETTINGS_UPDATED]: "Configurações atualizadas",
};

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

export const ADMIN_DEFAULT_PAGE_SIZE = 8;
