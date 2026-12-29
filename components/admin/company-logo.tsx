import { cn, initials } from "@/lib/utils";

interface CompanyLogoProps {
  name: string;
  logoUrl?: string | null;
  className?: string;
  textClassName?: string;
}

export function CompanyLogo({
  name,
  logoUrl,
  className,
  textClassName,
}: CompanyLogoProps) {
  return (
    <span
      className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-background text-xs font-bold text-white",
        !logoUrl && "border-transparent bg-gradient-to-br from-orange-500 to-amber-500",
        className,
      )}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl}
          alt={`Logo de ${name}`}
          className="h-full w-full object-contain p-0.5"
          draggable={false}
        />
      ) : (
        <span className={textClassName}>{initials(name)}</span>
      )}
    </span>
  );
}
