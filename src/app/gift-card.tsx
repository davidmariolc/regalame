import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Pencil,
  Store,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { type MouseEvent, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { GiftForm } from "./gift-form";
import type { Gift, GiftDetails } from "./use-gift-list";
import { useReducedMotion } from "./use-reduced-motion";

export function removeGiftButtonId(giftId: string) {
  return `remove-${giftId}`;
}

export function GiftCard({
  first,
  gift,
  last,
  onMove,
  onRemove,
  onSave,
}: {
  first: boolean;
  gift: Gift;
  last: boolean;
  onMove: (
    gift: Gift,
    direction: -1 | 1,
    button: HTMLButtonElement
  ) => Promise<void>;
  onRemove: (gift: Gift, button: HTMLButtonElement) => Promise<void>;
  onSave: (details: GiftDetails, id?: string) => Promise<void>;
}) {
  const reduceMotion = useReducedMotion();
  const move = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const button = event.currentTarget;
      if (button.ariaDisabled !== "true") {
        onMove(gift, button.value === "up" ? -1 : 1, button);
      }
    },
    [gift, onMove]
  );
  const remove = useCallback(
    (event: MouseEvent<HTMLButtonElement>) =>
      onRemove(gift, event.currentTarget),
    [gift, onRemove]
  );

  return (
    <motion.li
      animate={{ opacity: 1, y: 0 }}
      className="flex min-w-0 flex-col rounded-3xl border bg-card p-5 text-left shadow-sm"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      transition={{ duration: reduceMotion ? 0 : 0.22 }}
    >
      <div className="mb-4 flex items-start justify-between">
        <Image
          alt={gift.photo ? "Foto del regalo" : "Regalo navideño"}
          className="size-16 rounded-lg object-contain"
          height={64}
          src={gift.photo ?? "/regalame.svg"}
          width={64}
        />
        <GiftForm gift={gift} onSave={onSave}>
          <Button
            aria-label={`Editar ${gift.name}`}
            className="size-11 rounded-full bg-accent/60"
            size="icon"
            title={`Editar ${gift.name}`}
            type="button"
            variant="ghost"
          >
            <Pencil aria-hidden="true" className="size-5" />
          </Button>
        </GiftForm>
      </div>
      <h2 className="wrap-anywhere font-black text-xl">{gift.name}</h2>
      {!!gift.description && (
        <p className="wrap-anywhere mt-1 whitespace-pre-line text-muted-foreground">
          {gift.description}
        </p>
      )}
      {!!gift.store && (
        <p className="wrap-anywhere mt-3 flex items-center gap-2 font-bold">
          <Store aria-hidden="true" className="size-4 shrink-0" />
          {gift.store}
        </p>
      )}
      {!!gift.link && (
        <a
          className="mt-2 inline-flex w-fit items-center gap-2 font-extrabold text-primary hover:underline"
          href={gift.link}
          rel="noreferrer"
          target="_blank"
        >
          Enlace de compra
          <ExternalLink aria-hidden="true" className="size-4" />
        </a>
      )}
      <div className="mt-auto flex items-center gap-1 pt-3">
        {[
          {
            direction: "up",
            disabled: first,
            Icon: ArrowUp,
            label: `Subir ${gift.name}`,
          },
          {
            direction: "down",
            disabled: last,
            Icon: ArrowDown,
            label: `Bajar ${gift.name}`,
          },
        ].map(({ direction, disabled, Icon, label }) => (
          <Button
            aria-disabled={disabled}
            aria-label={label}
            className="size-11 rounded-full aria-disabled:opacity-40"
            id={`move-${gift.id}-${direction}`}
            key={direction}
            onClick={move}
            size="icon"
            title={label}
            type="button"
            value={direction}
            variant="ghost"
          >
            <Icon aria-hidden="true" className="size-5" />
          </Button>
        ))}
        <Button
          aria-label={`Eliminar ${gift.name}`}
          className="ml-auto size-11 rounded-full text-destructive hover:text-destructive"
          id={removeGiftButtonId(gift.id)}
          onClick={remove}
          size="icon"
          title={`Eliminar ${gift.name}`}
          type="button"
          variant="ghost"
        >
          <Trash2 aria-hidden="true" className="size-5" />
        </Button>
      </div>
    </motion.li>
  );
}
