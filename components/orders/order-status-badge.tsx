import { Badge } from "@/components/ui/badge";
import {
  ORDER_STATUS_BADGE_CLASSES,
  ORDER_STATUS_DOT_CLASSES,
  ORDER_STATUS_LABELS,
} from "@/lib/order-status";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/order";

interface OrderStatusBadgeProps {
  status: OrderStatus;
  className?: string;
  hideDot?: boolean;
}

export function OrderStatusBadge({
  status,
  className,
  hideDot = false,
}: OrderStatusBadgeProps) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1.5 whitespace-nowrap px-2.5 py-1",
        ORDER_STATUS_BADGE_CLASSES[status],
        className,
      )}
    >
      {!hideDot && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full", ORDER_STATUS_DOT_CLASSES[status])}
        />
      )}
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}
