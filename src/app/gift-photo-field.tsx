import { Camera, ImagePlus, X } from "lucide-react";
import Image from "next/image";
import {
  type ChangeEvent,
  type ChangeEventHandler,
  type ClipboardEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { prepareGiftPhoto } from "./gift-photo";

export function useGiftPhoto(initialPhoto?: string, importedPhoto?: string) {
  const [localPhoto, setLocalPhoto] = useState<string | null | undefined>(
    initialPhoto
  );
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const photoChange = useRef(0);

  const choosePhoto = useCallback(async (file: File) => {
    photoChange.current += 1;
    const change = photoChange.current;
    setPhotoBusy(true);
    setPhotoError("");
    try {
      const prepared = await prepareGiftPhoto(file);
      if (change === photoChange.current) {
        setLocalPhoto(prepared);
      }
    } catch {
      if (change === photoChange.current) {
        setPhotoError("No pudimos abrir esa imagen. Prueba con otra foto.");
      }
    } finally {
      if (change === photoChange.current) {
        setPhotoBusy(false);
      }
    }
  }, []);

  const uploadPhoto = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0];
      if (file) {
        choosePhoto(file);
        event.currentTarget.value = "";
      }
    },
    [choosePhoto]
  );

  const pastePhoto = useCallback(
    (event: ClipboardEvent<HTMLFormElement>) => {
      if (event.defaultPrevented) {
        return;
      }
      const image = Array.from(event.clipboardData.files).find((file) =>
        file.type.startsWith("image/")
      );
      if (image) {
        event.preventDefault();
        choosePhoto(image);
      }
    },
    [choosePhoto]
  );

  const removePhoto = useCallback(() => {
    photoChange.current += 1;
    setLocalPhoto(null);
    setPhotoBusy(false);
    setPhotoError("");
  }, []);

  return {
    pastePhoto,
    photo: localPhoto === undefined ? importedPhoto : localPhoto,
    photoBusy,
    photoError,
    removePhoto,
    uploadPhoto,
  };
}

export function GiftPhotoField({
  onRemove,
  onUpload,
  photo,
}: {
  onRemove: () => void;
  onUpload: ChangeEventHandler<HTMLInputElement>;
  photo?: string | null;
}) {
  const Icon = photo ? Camera : ImagePlus;
  const input = useRef<HTMLInputElement>(null);
  const remove = useCallback(() => {
    input.current?.focus();
    onRemove();
  }, [onRemove]);
  return (
    <div className="relative">
      <label className="flex min-h-[78px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-[#a5b7a7] border-[1.5px] border-dashed bg-[#f0f5eb] p-3 text-sm focus-within:outline-2 focus-within:outline-ring focus-within:outline-offset-2 hover:border-ring">
        {!!photo && (
          <Image
            alt="Foto del regalo"
            className="h-[clamp(60px,calc(50dvh-240px),100px)] w-full rounded-lg object-contain"
            height={100}
            src={photo}
            width={300}
          />
        )}
        <span className="flex items-center gap-2">
          <Icon aria-hidden="true" size={19} />
          {photo ? "Cambiar foto" : "Subir foto"}
        </span>
        {!photo && (
          <small className="font-semibold text-muted-foreground">
            o pega una imagen
          </small>
        )}
        <input
          accept="image/*"
          aria-label={photo ? "Cambiar foto" : "Subir foto"}
          className="absolute inset-0 size-full cursor-pointer opacity-0 file:cursor-pointer"
          onChange={onUpload}
          ref={input}
          type="file"
        />
      </label>
      {!!photo && (
        <Button
          aria-label="Quitar foto"
          className="absolute top-1 right-1 size-11 rounded-full bg-card shadow-sm"
          onClick={remove}
          type="button"
          variant="ghost"
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
