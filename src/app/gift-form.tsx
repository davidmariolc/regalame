"use client";

import {
  type ReactNode,
  type SubmitEvent,
  useCallback,
  useId,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import type { Gift, GiftDetails } from "./use-gift-list";

const purchaseLink = /^https?:\/\/[^/\\\s][^\\\s]*$/i;

export function GiftForm({
  children,
  gift,
  onSave,
}: {
  children: ReactNode;
  gift?: Gift;
  onSave: (details: GiftDetails, id?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; link?: string }>({});
  const nameId = useId();
  const linkId = useId();

  const changeOpen = useCallback((next: boolean) => {
    setErrors({});
    setOpen(next);
  }, []);

  const submit = useCallback(
    (event: SubmitEvent<HTMLFormElement>) => {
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
      onSave(
        {
          description: String(data.get("description")).trim(),
          link,
          name,
          store: String(data.get("store")).trim(),
        },
        gift?.id
      );
      changeOpen(false);
    },
    [changeOpen, gift, onSave]
  );

  return (
    <Dialog onOpenChange={changeOpen} open={open}>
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
          <div className="grid gap-1">
            <label htmlFor={nameId}>Nombre del regalo</label>
            <input
              aria-describedby={errors.name ? `${nameId}-error` : undefined}
              aria-invalid={!!errors.name}
              className="gift-input"
              defaultValue={gift?.name}
              id={nameId}
              maxLength={60}
              name="name"
              placeholder="Ej. Bicicleta"
              required
            />
            {!!errors.name && (
              <p
                className="text-destructive text-sm"
                id={`${nameId}-error`}
                role="alert"
              >
                {errors.name}
              </p>
            )}
          </div>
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
          <label className="grid gap-1">
            Tienda
            <input
              className="gift-input"
              defaultValue={gift?.store}
              maxLength={30}
              name="store"
              placeholder="Nombre de la tienda"
            />
          </label>
          <div className="grid gap-1">
            <label htmlFor={linkId}>Enlace de compra</label>
            <input
              aria-describedby={errors.link ? `${linkId}-error` : undefined}
              aria-invalid={!!errors.link}
              className="gift-input"
              defaultValue={gift?.link}
              id={linkId}
              name="link"
              placeholder="https://..."
              type="url"
            />
            {!!errors.link && (
              <p
                className="text-destructive text-sm"
                id={`${linkId}-error`}
                role="alert"
              >
                {errors.link}
              </p>
            )}
          </div>
          <Button
            className="mt-2 h-12 rounded-full font-extrabold text-base"
            type="submit"
          >
            {gift ? "Guardar cambios" : "Guardar regalo"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
