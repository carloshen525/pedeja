"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  CircleAlert,
  ImagePlus,
  Trash2,
  Undo2,
  UploadCloud,
} from "lucide-react";
import { ProductImage } from "@/components/products/product-image";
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

interface ProductImageFieldProps {
  file: File | null;
  existingImageUrl: string | null;
  removeExisting: boolean;
  onFileChange: (file: File | null) => void;
  onRestoreExisting: () => void;
  onRemoveImage: () => void;
  disabled?: boolean;
}

function validateImageFile(file: File): string | null {
  const allowedTypes = new Set<string>(PRODUCT_IMAGE_MIME_TYPES);
  const declaredType = (file.type || "").toLowerCase();
  const extensionAllowed = hasAllowedProductImageExtension(file.name);

  if (declaredType) {
    if (!allowedTypes.has(declaredType)) {
      return "Formato inválido. Envie uma imagem JPG, JPEG, PNG ou WEBP.";
    }
  } else if (!extensionAllowed) {
    return "Formato inválido. Envie uma imagem JPG, JPEG, PNG ou WEBP.";
  }

  if (file.size <= 0) {
    return "O arquivo de imagem está vazio. Selecione outra imagem.";
  }
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    return `A imagem deve ter no máximo ${MAX_PRODUCT_IMAGE_MB} MB.`;
  }

  return null;
}

export function ProductImageField({
  file,
  existingImageUrl,
  removeExisting,
  onFileChange,
  onRestoreExisting,
  onRemoveImage,
  disabled = false,
}: ProductImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!disabled) return;
    setDragActive(false);
  }, [disabled]);

  const currentExistingUrl =
    existingImageUrl && !removeExisting ? existingImageUrl : null;
  const previewSrc = file ? previewUrl : currentExistingUrl;
  const hasImage = Boolean(file || currentExistingUrl);

  function openFilePicker() {
    if (disabled) return;
    inputRef.current?.click();
  }

  function acceptFile(candidate: File | null | undefined) {
    if (!candidate) return;
    const validationError = validateImageFile(candidate);
    if (validationError) {
      setFieldError(validationError);
      return;
    }
    setFieldError(null);
    onFileChange(candidate);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const candidate = event.target.files?.[0];
    event.target.value = "";
    acceptFile(candidate);
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (disabled) return;
    setDragActive(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (disabled) return;
    event.dataTransfer.dropEffect = "copy";
    if (!dragActive) setDragActive(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragActive(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragActive(false);
    if (disabled) return;
    const candidate = event.dataTransfer.files?.[0];
    if (!candidate) {
      setFieldError("Solte um arquivo de imagem válido.");
      return;
    }
    acceptFile(candidate);
  }

  function handleRemove() {
    setFieldError(null);
    onRemoveImage();
  }

  function handleRestore() {
    setFieldError(null);
    onRestoreExisting();
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor="product-image-input">Imagem do produto</Label>
        {file ? (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            Nova imagem selecionada
          </span>
        ) : currentExistingUrl ? (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
            Imagem atual
          </span>
        ) : null}
      </div>

      <div
        data-testid="product-image-dropzone"
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative overflow-hidden rounded-2xl border-2 border-dashed bg-muted/30 transition-all duration-200",
          dragActive
            ? "border-primary bg-primary/5 ring-4 ring-primary/10"
            : "border-border",
          fieldError && "border-destructive/60",
          disabled && "opacity-60",
        )}
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
          {previewSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewSrc}
              alt="Pré-visualização da imagem do produto"
              className="h-full w-full select-none object-cover animate-fade-in"
              draggable={false}
            />
          ) : (
            <ProductImage
              alt="Sem imagem"
              sizes="(max-width: 640px) 90vw, 440px"
              className="h-full w-full"
            />
          )}

          {dragActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/90 p-4 text-center backdrop-blur-sm animate-fade-in">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
                <UploadCloud className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold">Solte a imagem aqui</p>
              <p className="text-xs text-muted-foreground">
                JPG, JPEG, PNG ou WEBP · até {MAX_PRODUCT_IMAGE_MB} MB
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 border-t bg-background/95 p-3">
          {!hasImage ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openFilePicker}
              disabled={disabled}
            >
              <ImagePlus />
              Escolher imagem
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={openFilePicker}
                disabled={disabled}
              >
                <ImagePlus />
                Trocar imagem
              </Button>
              {file && currentExistingUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRestore}
                  disabled={disabled}
                >
                  <Undo2 />
                  Usar imagem atual
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                disabled={disabled}
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 />
                Remover
              </Button>
            </>
          )}
        </div>

        <input
          ref={inputRef}
          id="product-image-input"
          type="file"
          accept={PRODUCT_IMAGE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          disabled={disabled}
          onChange={handleInputChange}
        />
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Arraste e solte uma imagem ou clique em{" "}
        <span className="font-medium text-foreground">Escolher imagem</span>.
        Formatos aceitos: JPG, JPEG, PNG e WEBP, até {MAX_PRODUCT_IMAGE_MB} MB.
        A imagem é redimensionada automaticamente e otimizada para o catálogo.
      </p>

      {fieldError && (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium text-destructive animate-fade-in"
        >
          <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{fieldError}</span>
        </p>
      )}
    </div>
  );
}
