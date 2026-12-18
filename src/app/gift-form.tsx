"use client";

import {
  type ChangeEvent,
  type ClipboardEvent,
  type ComponentProps,
  type ReactNode,
  type SubmitEvent,
  useCallback,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { isPurchaseLink, purchaseLinkError } from "./gift-import";
import { GiftLinkEntry } from "./gift-link-entry";
import { prepareGiftPhoto } from "./gift-photo";
import { GiftPhotoField } from "./gift-photo-field";
import { useGiftImport } from "./use-gift-import";
import type { Gift, GiftDetails } from "./use-gift-list";

const nameLimit = 60;
const storeLimit = 30;

function GiftInput({
  label,
  error,
  ...props
}: ComponentProps<"input"> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label htmlFor={id}>{label}</label>
      <input
        {...props}
        aria-describedby={error ? `${id}-error` : undefined}
        aria-invalid={!!error}
        className="gift-input"
        id={id}
      />
      {!!error && (
        <p className="text-destructive text-sm" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function GiftFields({
  gift,
  initialLink,
  onSave,
  saving,
}: {
  gift?: Gift;
  initialLink: string;
  onSave: (details: GiftDetails) => Promise<void>;
  saving: boolean;
}) {
  const [link, setLink] = useState(initialLink || gift?.link || "");
  const [name, setName] = useState(gift?.name);
  const [store, setStore] = useState(gift?.store || undefined);
  const [localPhoto, setLocalPhoto] = useState<string | null | undefined>(
    gift?.photo
  );
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const photoChange = useRef(0);
  const [submitted, setSubmitted] = useState(false);
  const { cancelImport, imported, startImport } = useGiftImport(initialLink);
  const visibleName = name ?? imported.name ?? "";
  const visibleStore = store ?? imported.store ?? "";
  const photo = localPhoto === undefined ? imported.photo : localPhoto;
  const hasName = Boolean(visibleName.trim());
  const nameError =
    (!hasName && "Escribe el nombre del regalo.") ||
    (visibleName.trim().length > nameLimit &&
      `Acorta el nombre a ${nameLimit} caracteres.`);
  const storeError =
    visibleStore.trim().length > storeLimit
      ? `Acorta el nombre de la tienda a ${storeLimit} caracteres.`
      : undefined;
  const linkInvalid = Boolean(link.trim()) && !isPurchaseLink(link.trim());
  const canSave = !(saving || photoBusy || imported.pending);

  const changeLink = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      setLink(event.target.value);
      cancelImport();
    },
    [cancelImport]
  );

  const pasteLink = useCallback(
    (event: ClipboardEvent<HTMLInputElement>) => {
      const pasted = event.clipboardData.getData("text/plain").trim();
      if (isPurchaseLink(pasted)) {
        event.preventDefault();
        setLink(pasted);
        startImport(pasted);
      }
    },
    [startImport]
  );

  const changeName = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setName(event.target.value);
  }, []);

  const changeStore = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setStore(event.target.value);
  }, []);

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

  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!canSave) {
        return;
      }
      const form = event.currentTarget;
      const invalidField =
        (nameError && "name") ||
        (storeError && "store") ||
        (linkInvalid && "link");
      if (invalidField) {
        setSubmitted(true);
        form
          .querySelector<HTMLInputElement>(`[name="${invalidField}"]`)
          ?.focus();
        return;
      }
      const details = new FormData(form);
      await onSave({
        description: String(details.get("description")).trim(),
        link: link.trim(),
        name: visibleName.trim(),
        photo: photo ?? undefined,
        store: visibleStore.trim(),
      });
    },
    [
      canSave,
      link,
      linkInvalid,
      nameError,
      onSave,
      photo,
      storeError,
      visibleName,
      visibleStore,
    ]
  );

  return (
    <form
      className="grid gap-4 font-extrabold"
      noValidate
      onPaste={pastePhoto}
      onSubmit={submit}
    >
      <GiftInput
        error={(hasName || submitted) && nameError ? nameError : undefined}
        label="Nombre del regalo"
        maxLength={nameLimit}
        name="name"
        onChange={changeName}
        placeholder="Ej. Bicicleta"
        required
        value={visibleName}
      />
      <label className="grid gap-1">
        Descripción
        <textarea
          className="gift-input resize-y"
          defaultValue={gift?.description}
          maxLength={100}
          name="description"
          placeholder="Talla, color u otros detalles"
          rows={2}
        />
      </label>
      <GiftInput
        error={storeError}
        label="Tienda"
        maxLength={storeLimit}
        name="store"
        onChange={changeStore}
        placeholder="Nombre de la tienda"
        value={visibleStore}
      />
      <div>
        <GiftInput
          error={submitted && linkInvalid ? purchaseLinkError : undefined}
          label="Enlace de compra (opcional)"
          name="link"
          onChange={changeLink}
          onPaste={pasteLink}
          placeholder="https://..."
          type="url"
          value={link}
        />
        <p
          className="mt-1 font-semibold text-muted-foreground text-sm"
          role="status"
        >
          {imported.message}
          {!!imported.photoUnavailable &&
            !photo &&
            " No pudimos preparar la foto de la tienda. Puedes usar una foto local o la ilustración navideña."}
        </p>
      </div>
      <GiftPhotoField
        busy={photoBusy}
        error={photoError}
        onRemove={removePhoto}
        onUpload={uploadPhoto}
        photo={photo}
      />
      <div className={gift ? "mt-2 grid gap-2 sm:grid-cols-2" : "mt-2 grid"}>
        {!!gift && (
          <DialogClose asChild>
            <Button
              className="h-12 rounded-full font-extrabold text-base"
              disabled={saving}
              type="button"
              variant="outline"
            >
              Cancelar
            </Button>
          </DialogClose>
        )}
        <Button
          className="h-12 rounded-full font-extrabold text-base"
          disabled={!canSave}
          type="submit"
        >
          {gift ? "Guardar cambios" : "Guardar regalo"}
        </Button>
      </div>
    </form>
  );
}

export function GiftForm({
  children,
  gift,
  linkEntryDisabled,
  onSave,
}: {
  children: ReactNode;
  gift?: Gift;
  linkEntryDisabled?: boolean;
  onSave: (details: GiftDetails, id?: string) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [initialLink, setInitialLink] = useState("");
  const entry = useRef<HTMLInputElement>(null);
  const openFromLink = useCallback((link: string) => {
    setInitialLink(link);
    setOpen(true);
  }, []);

  const save = useCallback(
    async (details: GiftDetails) => {
      setSaving(true);
      try {
        await onSave(details, gift?.id);
        setOpen(false);
      } finally {
        setSaving(false);
      }
    },
    [gift?.id, onSave]
  );

  const changeOpen = useCallback((next: boolean) => {
    if (next) {
      setInitialLink("");
    }
    setOpen(next);
  }, []);

  const restoreEntryFocus = useCallback(
    (event: Event) => {
      if (initialLink && entry.current && !entry.current.disabled) {
        event.preventDefault();
        entry.current.focus();
      }
    },
    [initialLink]
  );

  return (
    <Dialog onOpenChange={saving ? undefined : changeOpen} open={open}>
      {linkEntryDisabled !== undefined && (
        <GiftLinkEntry
          disabled={linkEntryDisabled}
          inputRef={entry}
          onImport={openFromLink}
        />
      )}
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:p-8"
        onCloseAutoFocus={restoreEntryFocus}
      >
        <div>
          <DialogTitle className="pr-8 font-black text-2xl">
            {gift ? "Editar regalo" : "Agregar regalo"}
          </DialogTitle>
          <DialogDescription>
            Solo necesitas el nombre del regalo.
          </DialogDescription>
        </div>
        {!!open && (
          <GiftFields
            gift={gift}
            initialLink={initialLink}
            onSave={save}
            saving={saving}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
