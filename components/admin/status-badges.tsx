import { Ban, CircleCheck, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  COMPANY_STATUS_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  type CompanyStatusValue,
  type SubscriptionStatusValue,
} from "@/lib/company";
import { cn } from "@/lib/utils";

const COMPANY_BADGE_CLASSES: Record<string, string> = {
  ACTIVE:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  BLOCKED:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
};

const SUBSCRIPTION_BADGE_CLASSES: Record<string, string> = {
  ACTIVE:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  TRIAL:
    "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
  SUSPENDED:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  EXPIRED:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
  CANCELED:
    "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

export function CompanyStatusBadge({ status }: { status: CompanyStatusValue }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 whitespace-nowrap px-2.5 py-1",
        COMPANY_BADGE_CLASSES[status],
      )}
    >
      {status === "ACTIVE" ? (
        <CircleCheck className="h-3 w-3" />
      ) : (
        <Ban className="h-3 w-3" />
      )}
      {COMPANY_STATUS_LABELS[status]}
    </Badge>
  );
}

export function SubscriptionStatusBadge({
  status,
}: {
  status: SubscriptionStatusValue;
}) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 whitespace-nowrap px-2.5 py-1",
        SUBSCRIPTION_BADGE_CLASSES[status],
      )}
    >
      <Clock className="h-3 w-3" />
      {SUBSCRIPTION_STATUS_LABELS[status]}
    </Badge>
  );
}

export function ActiveStatusBadge({ active }: { active: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 whitespace-nowrap px-2.5 py-1",
        active
          ? COMPANY_BADGE_CLASSES.ACTIVE
          : "border-zinc-200 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          active ? "bg-emerald-500" : "bg-zinc-400",
        )}
      />
      {active ? "Ativo" : "Bloqueado"}
    </Badge>
  );
}
