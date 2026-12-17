import Image from "next/image";
import type { ChangeEventHandler } from "react";
import { Button } from "@/components/ui/button";

export function GiftPhotoField({
  busy,
  error,
  onRemove,
  onUpload,
  photo,
}: {
  busy: boolean;
  error: string;
  onRemove: () => void;
  onUpload: ChangeEventHandler<HTMLInputElement>;
  photo?: string | null;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1">Foto (opcional)</legend>
      {!!photo && (
        <Image
          alt="Foto del regalo"
          className="h-24 w-32 rounded-xl bg-accent/60 object-contain"
          height={96}
          src={photo}
          width={128}
        />
      )}
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex h-11 cursor-pointer items-center rounded-full border bg-card px-4 text-sm focus-within:ring-2 focus-within:ring-ring">
          {photo ? "Cambiar foto" : "Subir foto"}
          <input
            accept="image/*"
            className="sr-only"
            onChange={onUpload}
            type="file"
          />
        </label>
        {!!photo && (
          <Button
            className="h-11 rounded-full"
            onClick={onRemove}
            type="button"
            variant="ghost"
          >
            Quitar foto
          </Button>
        )}
      </div>
      <p className="font-semibold text-muted-foreground text-sm">
        También puedes pegar una imagen en el formulario.
      </p>
      {!!busy && (
        <p className="text-sm" role="status">
          Preparando tu foto…
        </p>
      )}
      {!!error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
