import {
  ArrowDown,
  ArrowUp,
  Ellipsis,
  ExternalLink,
  Pencil,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import { type MouseEvent, useCallback } from "react";
import { Button } from "@/components/ui/button";
import styles from "./gift-card.module.css";
import type { Gift } from "./use-gift-list";
import { useReducedMotion } from "./use-reduced-motion";

export function removeGiftButtonId(giftId: string) {
  return `remove-${giftId}`;
}

function GiftDetailsView({ gift }: { gift: Gift }) {
  const store = (
    <>
      <Store aria-hidden="true" className="shrink-0" size={15} />
      {gift.store || "Enlace de compra"}
    </>
  );
  return (
    <div className="min-w-0 flex-1">
      <h2>{gift.name}</h2>
      {!!gift.description && <p>{gift.description}</p>}
      {gift.link ? (
        <a
          className={`${styles.shop} text-primary underline-offset-3 hover:underline`}
          href={gift.link}
          rel="noreferrer"
          target="_blank"
        >
          {store}
          <ExternalLink aria-hidden="true" className="shrink-0" size={13} />
        </a>
      ) : (
        !!gift.store && <span className={styles.shop}>{store}</span>
      )}
    </div>
  );
}

export function GiftCard({
  expanded,
  gift,
  last,
  position,
  onToggle,
  onMove,
  onRemove,
  onEdit,
}: {
  expanded: boolean;
  gift: Gift;
  last: boolean;
  position: number;
  onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
  onMove: (
    gift: Gift,
    direction: -1 | 1,
    button: HTMLButtonElement
  ) => Promise<void>;
  onRemove: (gift: Gift, button: HTMLButtonElement) => Promise<void>;
  onEdit: (gift: Gift, button: HTMLButtonElement) => void;
}) {
  const reduceMotion = useReducedMotion();
  const edit = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => onEdit(gift, event.currentTarget),
    [gift, onEdit]
  );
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

  const OptionsIcon = expanded ? X : Ellipsis;
  return (
    <motion.li
      animate={{ opacity: 1, y: 0 }}
      className={styles.card}
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
    >
      <div className={styles.row}>
        <div className={styles.summary}>
          <div className={styles.thumbnail}>
            <Image
              alt={gift.photo ? "Foto del regalo" : "Regalo navideño"}
              className={`size-full rounded-xl object-contain ${gift.photo ? "" : "scale-[0.72]"}`}
              height={110}
              src={gift.photo ?? "/regalitos.svg"}
              width={110}
            />
          </div>
          <GiftDetailsView gift={gift} />
          <div className="flex flex-col">
            <Button
              aria-haspopup="dialog"
              aria-label={`Editar ${gift.name}`}
              className="size-11 rounded-full bg-muted motion-safe:active:scale-95"
              onClick={edit}
              size="icon"
              title={`Editar ${gift.name}`}
              type="button"
              variant="ghost"
            >
              <Pencil aria-hidden="true" className="size-[17px]" />
            </Button>
            <Button
              aria-expanded={expanded}
              aria-label={`Más opciones de ${gift.name}`}
              className="size-11 rounded-full motion-safe:active:scale-95"
              onClick={onToggle}
              size="icon"
              title={expanded ? "Cerrar opciones" : "Más opciones"}
              type="button"
              value={gift.id}
              variant="ghost"
            >
              <OptionsIcon aria-hidden="true" className="size-[22px]" />
            </Button>
          </div>
        </div>
        {!!expanded && (
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 flex items-center gap-px border-foreground/10 border-t pt-[7px]"
            initial={reduceMotion ? false : { opacity: 0, y: -5 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: "easeOut" }}
          >
            <Button
              aria-disabled={position === 1}
              aria-label={`Subir ${gift.name}`}
              className="size-11 rounded-full aria-disabled:opacity-30"
              id={`move-${gift.id}-up`}
              onClick={move}
              size="icon"
              title={`Subir ${gift.name}`}
              type="button"
              value="up"
              variant="ghost"
            >
              <ArrowUp aria-hidden="true" className="size-[19px]" />
            </Button>
            <span className="font-black text-sm tabular-nums">
              {String(position).padStart(2, "0")}
            </span>
            <Button
              aria-disabled={last}
              aria-label={`Bajar ${gift.name}`}
              className="size-11 rounded-full aria-disabled:opacity-30"
              id={`move-${gift.id}-down`}
              onClick={move}
              size="icon"
              title={`Bajar ${gift.name}`}
              type="button"
              value="down"
              variant="ghost"
            >
              <ArrowDown aria-hidden="true" className="size-[19px]" />
            </Button>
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
              <Trash2 aria-hidden="true" className="size-[18px]" />
            </Button>
          </motion.div>
        )}
      </div>
    </motion.li>
  );
}
