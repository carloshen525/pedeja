import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type StatTone = "sky" | "violet" | "orange" | "amber" | "emerald" | "rose";

const TONE_CLASSES: Record<StatTone, { icon: string; glow: string }> = {
  sky: {
    icon: "bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
    glow: "bg-sky-500/15",
  },
  violet: {
    icon: "bg-violet-500/12 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
    glow: "bg-violet-500/15",
  },
  orange: {
    icon: "bg-primary/12 text-primary dark:bg-primary/15",
    glow: "bg-primary/20",
  },
  amber: {
    icon: "bg-amber-500/15 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
    glow: "bg-amber-500/15",
  },
  emerald: {
    icon: "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
    glow: "bg-emerald-500/15",
  },
  rose: {
    icon: "bg-red-500/12 text-red-600 dark:bg-red-500/15 dark:text-red-400",
    glow: "bg-red-500/15",
  },
};

interface StatCardProps {
  label: string;
  value: string;
  helper: string;
  icon: LucideIcon;
  tone: StatTone;
  className?: string;
}

export function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone,
  className,
}: StatCardProps) {
  const toneClasses = TONE_CLASSES[tone];

  return (
    <Card
      className={cn(
        "group relative overflow-hidden p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md",
        className,
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-70 blur-2xl transition-opacity duration-300 group-hover:opacity-100",
          toneClasses.glow,
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight sm:text-3xl">
            {value}
          </p>
        </div>
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
            toneClasses.icon,
          )}
        >
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className="relative mt-3 text-xs leading-relaxed text-muted-foreground">
        {helper}
      </p>
    </Card>
  );
}
