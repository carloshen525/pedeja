"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { PRODUCT_IMAGE_PLACEHOLDER } from "@/lib/product-images";
import { cn } from "@/lib/utils";

interface ProductImageProps {
  imageUrl?: string | null;
  thumbnailUrl?: string | null;
  alt: string;
  className?: string;
  imageClassName?: string;
  sizes?: string;
  useOriginal?: boolean;
}

export function ProductImage({
  imageUrl,
  thumbnailUrl,
  alt,
  className,
  imageClassName,
  sizes = "(max-width: 640px) 50vw, 220px",
  useOriginal = false,
}: ProductImageProps) {
  const candidate = useOriginal ? imageUrl : (thumbnailUrl ?? imageUrl);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [candidate]);

  const isPlaceholder = !candidate || failedSrc === candidate;
  const src = isPlaceholder ? PRODUCT_IMAGE_PLACEHOLDER : candidate;

  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      <Image
        key={src}
        src={src}
        alt={isPlaceholder ? "Sem imagem" : alt}
        fill
        unoptimized
        sizes={sizes}
        loading="lazy"
        draggable={false}
        onError={() => {
          if (!isPlaceholder) setFailedSrc(candidate);
        }}
        className={cn(
          "h-full w-full select-none",
          isPlaceholder ? "object-contain" : "object-cover",
          imageClassName,
        )}
      />
    </div>
  );
}
