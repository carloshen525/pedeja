"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Building2, CircleAlert, ImagePlus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  hasAllowedProductImageExtension,
  MAX_PRODUCT_IMAGE_BYTES,
  MAX_PRODUCT_IMAGE_MB,
  PRODUCT_IMAGE_ACCEPT,
  PRODUCT_IMAGE_MIME_TYPES,
} from "@/lib/product-images";
import { cn } from "@/lib/utils";

interface BrandingLogoFieldProps {
  label?: string;
  file: File | null;
  existingLogoUrl: string | null;
  removeExisting: boolean;
  disabled?: boolean;
  variant?: "logo" | "banner";
  onFileChange: (file: File | null) => void;
  onRestoreExisting: () => void;
  onRemoveImage: () => void;
}

function validateLogoFile(file: File): string | null {
  const allowedTypes = new Set<string>(PRODUCT_IMAGE_MIME_TYPES);
  const declaredType = (file.type || "").toLowerCase();
  if (declaredType) {
    if (!allowedTypes.has(declaredType)) {
      return "Formato inválido. Envie uma imagem JPG, JPEG, PNG ou WEBP.";
    }
  } else if (!hasAllowedProductImageExtension(file.name)) {
    return "Formato inválido. Envie uma imagem JPG, JPEG, PNG ou WEBP.";
  }
  if (file.size <= 0) return "O arquivo de imagem está vazio.";
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return `A imagem deve ter no máximo ${MAX_PRODUCT_IMAGE_MB} MB.`;
  }
  return null;
}

export function BrandingLogoField({
  label = "Logo",
  file,
  existingLogoUrl,
  removeExisting,
  disabled = false,
  variant = "logo",
  onFileChange,
  onRestoreExisting,
  onRemoveImage,
}: BrandingLogoFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const currentExisting =
    existingLogoUrl && !removeExisting ? existingLogoUrl : null;
  const previewSrc = file ? previewUrl : currentExisting;
  const hasLogo = Boolean(previewSrc);

  function acceptFile(candidate: File | null | undefined) {
    if (!candidate) return;
    const validationError = validateLogoFile(candidate);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    onFileChange(candidate);
  }

  function handleInput(event: ChangeEvent<HTMLInputElement>) {
    const candidate = event.target.files?.[0];
    event.target.value = "";
    acceptFile(candidate);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    if (disabled) return;
    acceptFile(event.dataTransfer.files?.[0]);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="branding-logo-input">{label}</Label>
        {file ? (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            Novo logo selecionado
          </span>
        ) : currentExisting ? (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
            Logo atual
          </span>
        ) : null}
      </div>

      <div
        data-testid="branding-logo-dropzone"
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={cn(
          "overflow-hidden rounded-2xl border-2 border-dashed bg-muted/30 transition-colors",
          dragActive ? "border-primary bg-primary/5" : "border-border",
          error && "border-destructive/60",
          disabled && "opacity-60",
        )}
      >
        <div className="flex items-center justify-center bg-muted/30 p-4">
          {previewSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewSrc}
              alt={variant === "banner" ? "Pré-visualização do banner" : "Pré-visualização do logo"}
              className={cn(
                "border bg-background shadow-sm animate-fade-in",
                variant === "banner"
                  ? "h-28 w-full max-w-sm rounded-xl object-cover"
                  : "h-28 w-28 rounded-2xl object-contain",
              )}
              draggable={false}
            />
          ) : (
            <div
              className={cn(
                "flex flex-col items-center justify-center gap-1.5 border bg-background text-muted-foreground",
                variant === "banner"
                  ? "h-28 w-full max-w-sm rounded-xl"
                  : "h-28 w-28 rounded-2xl",
              )}
            >
              <Building2 className="h-7 w-7" />
              <span className="text-[10px] font-semibold">
                {variant === "banner" ? "Sem banner" : "Sem logo"}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 border-t bg-background/95 p-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            <ImagePlus />
            {hasLogo ? "Trocar logo" : "Escolher logo"}
          </Button>
          {file && currentExisting && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => {
                setError(null);
                onRestoreExisting();
              }}
            >
              <Undo2 />
              Usar atual
            </Button>
          )}
          {hasLogo && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => {
                setError(null);
                onRemoveImage();
              }}
            >
              <Trash2 />
              Remover
            </Button>
          )}
        </div>

        <input
          ref={inputRef}
          id="branding-logo-input"
          type="file"
          accept={PRODUCT_IMAGE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          disabled={disabled}
          onChange={handleInput}
        />
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">
        Arraste e solte ou selecione uma imagem JPG, JPEG, PNG ou WEBP de até{" "}
        {MAX_PRODUCT_IMAGE_MB} MB.
      </p>
      {error && (
        <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
          <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
