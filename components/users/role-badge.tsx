import {
  ChefHat,
  ClipboardList,
  ShieldCheck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS, type Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const ROLE_ICONS: Record<Role, LucideIcon> = {
  SUPER_ADMIN: ShieldCheck,
  ADMIN: ShieldCheck,
  ATTENDANT: ClipboardList,
  CASHIER: Wallet,
  KITCHEN: ChefHat,
};

export const ROLE_BADGE_CLASSES: Record<Role, string> = {
  SUPER_ADMIN:
    "border-amber-300 bg-amber-100 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200",
  ADMIN:
    "border-primary/25 bg-primary/10 text-primary dark:border-primary/30 dark:bg-primary/15",
  ATTENDANT:
    "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
  CASHIER:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  KITCHEN:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
};

interface RoleBadgeProps {
  role: Role;
  className?: string;
  hideIcon?: boolean;
}

export function RoleBadge({ role, className, hideIcon = false }: RoleBadgeProps) {
  const Icon = ROLE_ICONS[role];

  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 whitespace-nowrap px-2.5 py-1", ROLE_BADGE_CLASSES[role], className)}
    >
      {!hideIcon && <Icon className="h-3 w-3" />}
      {ROLE_LABELS[role]}
    </Badge>
  );
}
