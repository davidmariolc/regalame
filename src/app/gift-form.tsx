"use client";

import {
  type ComponentProps,
  type ReactNode,
  type SubmitEvent,
  useCallback,
  useId,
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
import type { Gift, GiftDetails } from "./use-gift-list";

const purchaseLink = /^https?:\/\/[^/\\\s][^\\\s]*$/i;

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

export function GiftForm({
  children,
  gift,
  onSave,
}: {
  children: ReactNode;
  gift?: Gift;
  onSave: (details: GiftDetails, id?: string) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; link?: string }>({});

  const changeOpen = useCallback((next: boolean) => {
    setErrors({});
    setOpen(next);
  }, []);

  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      const name = String(data.get("name")).trim();
      const link = String(data.get("link")).trim();
      const invalidLink =
        link && !(purchaseLink.test(link) && URL.canParse(link));
      if (!name || invalidLink) {
        setErrors({
          link: invalidLink
            ? "Usa una dirección válida que empiece por http:// o https://."
            : undefined,
          name: name ? undefined : "Escribe el nombre del regalo.",
        });
        form
          .querySelector<HTMLInputElement>(
            name ? '[name="link"]' : '[name="name"]'
          )
          ?.focus();
        return;
      }
      setSaving(true);
      await onSave(
        {
          description: String(data.get("description")).trim(),
          link,
          name,
          store: String(data.get("store")).trim(),
        },
        gift?.id
      );
      setSaving(false);
      changeOpen(false);
    },
    [changeOpen, gift, onSave]
  );

  return (
    <Dialog onOpenChange={saving ? undefined : changeOpen} open={open}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:p-8">
        <div>
          <DialogTitle className="pr-8 font-black text-2xl">
            {gift ? "Editar regalo" : "Agregar regalo"}
          </DialogTitle>
          <DialogDescription>
            Solo necesitas el nombre del regalo.
          </DialogDescription>
        </div>
        <form
          className="grid gap-4 font-extrabold"
          noValidate
          onSubmit={submit}
        >
          <GiftInput
            defaultValue={gift?.name}
            error={errors.name}
            label="Nombre del regalo"
            maxLength={60}
            name="name"
            placeholder="Ej. Bicicleta"
            required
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
            defaultValue={gift?.store}
            label="Tienda"
            maxLength={30}
            name="store"
            placeholder="Nombre de la tienda"
          />
          <GiftInput
            defaultValue={gift?.link}
            error={errors.link}
            label="Enlace de compra"
            name="link"
            placeholder="https://..."
            type="url"
          />
          <div
            className={gift ? "mt-2 grid gap-2 sm:grid-cols-2" : "mt-2 grid"}
          >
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
              disabled={saving}
              type="submit"
            >
              {gift ? "Guardar cambios" : "Guardar regalo"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
