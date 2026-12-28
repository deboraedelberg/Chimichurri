"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, UtensilsCrossed, X } from "@/components/icons";

import { Button } from "@/components/ui/button";
import { ImageCropModal } from "@/components/ImageCropModal";
import { uploadImage } from "@/lib/upload-client";

interface PhotoUploaderProps {
  photoUrl: string | null;
  onPhotoChange: (url: string | null) => void;
}

/** Foto de portada: subir a Vercel Blob vía /api/upload. Sin foto, placeholder. */
export function PhotoUploader({ photoUrl, onPhotoChange }: PhotoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);

  function handlePick(file: File) {
    setError(null);
    setCropSrc(URL.createObjectURL(file));
  }

  function closeCrop() {
    if (cropSrc) URL.revokeObjectURL(cropSrc);
    setCropSrc(null);
  }

  async function handleUpload(file: File) {
    closeCrop();
    setUploading(true);
    setError(null);
    try {
      onPhotoChange(await uploadImage(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al subir la imagen");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handlePick(file);
          e.target.value = "";
        }}
      />

      <ImageCropModal imageSrc={cropSrc} onCancel={closeCrop} onSave={handleUpload} />

      <div className="relative aspect-video w-full overflow-hidden rounded-lg border bg-muted">
        {photoUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl} alt="Foto de la receta" className="h-full w-full object-cover" />
            <Button
              type="button"
              variant="destructive"
              size="icon"
              className="absolute right-2 top-2 h-9 w-9"
              onClick={() => onPhotoChange(null)}
              aria-label="Quitar foto"
            >
              <X className="h-4 w-4" />
            </Button>
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            <UtensilsCrossed className="h-10 w-10 text-muted-foreground/40" />
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}
              {uploading ? "Subiendo…" : "Subir foto"}
            </Button>
          </div>
        )}
      </div>

      {photoUrl && (
        <Button
          type="button"
          variant="outline"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? <Loader2 className="animate-spin" /> : <ImagePlus />}
          {uploading ? "Subiendo…" : "Cambiar foto"}
        </Button>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
