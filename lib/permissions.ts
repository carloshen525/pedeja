export const ROLES = [
  "SUPER_ADMIN",
  "ADMIN",
  "ATTENDANT",
  "CASHIER",
  "KITCHEN",
] as const;

export type Role = (typeof ROLES)[number];

export const TENANT_ROLES = ["ADMIN", "ATTENDANT", "CASHIER", "KITCHEN"] as const;

export type TenantRole = (typeof TENANT_ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Administrador",
  ATTENDANT: "Atendente",
  CASHIER: "Caixa",
  KITCHEN: "Cozinha",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  SUPER_ADMIN: "Proprietário da plataforma. Acessa exclusivamente o Painel Master.",
  ADMIN: "Acesso total à empresa: dashboard, comandas, cozinha, caixa, produtos, relatórios e usuários.",
  ATTENDANT: "Cria comandas, adiciona produtos e avança o status dos pedidos.",
  CASHIER: "Visualiza o dashboard e realiza o fechamento de comandas com pagamento.",
  KITCHEN: "Tela dedicada com os pedidos em preparo.",
};

export const ROLE_PERMISSION_SUMMARY: Record<TenantRole, string> = {
  ADMIN: "Gestão completa da empresa",
  ATTENDANT: "Salão e comandas",
  CASHIER: "Caixa e recebimentos",
  KITCHEN: "Cozinha e preparo",
};

export type NavIcon =
  | "LayoutDashboard"
  | "ClipboardList"
  | "ChefHat"
  | "Wallet"
  | "Package"
  | "Store"
  | "Megaphone"
  | "MessageCircle"
  | "BarChart3"
  | "Users";

export interface NavItem {
  href: string;
  label: string;
  description: string;
  icon: NavIcon;
  roles: Role[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    description: "Visão geral do movimento",
    icon: "LayoutDashboard",
    roles: ["ADMIN", "ATTENDANT", "CASHIER"],
  },
  {
    href: "/orders",
    label: "Comandas",
    description: "Abra comandas e lance pedidos",
    icon: "ClipboardList",
    roles: ["ADMIN", "ATTENDANT"],
  },
  {
    href: "/kitchen",
    label: "Cozinha",
    description: "Pedidos em preparo",
    icon: "ChefHat",
    roles: ["ADMIN", "KITCHEN"],
  },
  {
    href: "/cashier",
    label: "Caixa",
    description: "Receba e feche comandas",
    icon: "Wallet",
    roles: ["ADMIN", "CASHIER"],
  },
  {
    href: "/products",
    label: "Produtos",
    description: "Catálogo e categorias",
    icon: "Package",
    roles: ["ADMIN"],
  },
  {
    href: "/cardapio",
    label: "Cardápio Digital",
    description: "Link público, visual e QR Code",
    icon: "Store",
    roles: ["ADMIN"],
  },
  {
    href: "/marketing",
    label: "Marketing",
    description: "Campanhas, insights e rastreamento",
    icon: "Megaphone",
    roles: ["ADMIN"],
  },
  {
    href: "/configuracoes/whatsapp",
    label: "WhatsApp",
    description: "Configurações > WhatsApp",
    icon: "MessageCircle",
    roles: ["ADMIN"],
  },
  {
    href: "/reports",
    label: "Relatórios",
    description: "Vendas e faturamento",
    icon: "BarChart3",
    roles: ["ADMIN"],
  },
  {
    href: "/users",
    label: "Usuários",
    description: "Equipe e permissões",
    icon: "Users",
    roles: ["ADMIN"],
  },
];

export const HOME_BY_ROLE: Record<Role, string> = {
  SUPER_ADMIN: "/admin/dashboard",
  ADMIN: "/dashboard",
  ATTENDANT: "/orders",
  CASHIER: "/cashier",
  KITCHEN: "/kitchen",
};

export function getHomeForRole(role: Role): string {
  return HOME_BY_ROLE[role] ?? "/login";
}

export function getNavItemsForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function canAccessPath(role: Role, pathname: string): boolean {
  const normalized = pathname.split("?")[0].split("#")[0];
  const item = NAV_ITEMS.find(
    (navItem) =>
      normalized === navItem.href || normalized.startsWith(`${navItem.href}/`),
  );
  return Boolean(item?.roles.includes(role));
}

export function getPageTitle(pathname: string): string {
  const item = NAV_ITEMS.find(
    (navItem) => pathname === navItem.href || pathname.startsWith(`${navItem.href}/`),
  );
  return item?.label ?? "PedeJá";
}
