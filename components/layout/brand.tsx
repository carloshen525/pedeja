"use client";

import * as React from "react";
import Link from "next/link";
import { Croissant } from "lucide-react";
import { usePlatformBranding } from "@/hooks/use-platform-branding";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface BrandProps {
  href?: string;
  inverted?: boolean;
  compact?: boolean;
  className?: string;
  tagline?: string;
  onClick?: () => void;
}

export function Brand({
  href = "/",
  inverted = false,
  compact = false,
  className,
  tagline = APP_TAGLINE,
  onClick,
}: BrandProps) {
  const { platformName, logoUrl } = usePlatformBranding();
  const name = platformName?.trim() || APP_NAME;
  const isDefaultBrand = name === APP_NAME;

  const content = (
    <>
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-white shadow-lg shadow-primary/25"
        style={{
          backgroundImage:
            "linear-gradient(135deg, hsl(var(--primary)), hsl(var(--brand-accent, 38 92% 50%)))",
        }}
      >
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt=""
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <Croissant className="h-5 w-5" />
        )}
      </span>
      {!compact && (
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              "text-[17px] font-bold leading-none tracking-tight",
              inverted ? "text-white" : "text-foreground",
            )}
          >
            {isDefaultBrand ? (
              <>
                Pede<span className="text-primary">Já</span>
              </>
            ) : (
              name
            )}
          </span>
          <span
            className={cn(
              "mt-1 text-[11px] font-medium leading-none",
              inverted ? "text-white/55" : "text-muted-foreground",
            )}
          >
            {tagline}
          </span>
        </span>
      )}
    </>
  );

  if (!href) {
    return (
      <div
        className={cn("flex items-center gap-2.5", className)}
        aria-label={name}
      >
        {content}
      </div>
    );
  }

  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-xl outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
      aria-label={name}
    >
      {content}
    </Link>
  );
}
