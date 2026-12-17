"use client";

import { LockKeyhole, Plus, Undo2, UserRound } from "lucide-react";
import Image from "next/image";
import {
  type ChangeEvent,
  type MouseEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { GiftCard, removeGiftButtonId } from "./gift-card";
import { GiftForm } from "./gift-form";
import { GiftListOptions } from "./gift-list-options";
import { GiftPreview } from "./gift-preview";
import {
  type Gift,
  giftLimit,
  type RemovedGift,
  useGiftList,
} from "./use-gift-list";

export function GiftList() {
  const {
    clearList,
    failed,
    list,
    loading,
    moveGift,
    removeGift,
    restoreGift,
    saveGift,
    saveOwner,
  } = useGiftList();
  const [announcement, setAnnouncement] = useState("");
  const [focus, setFocus] = useState<
    { from: HTMLButtonElement; id: string } | undefined
  >(undefined);
  const [removed, setRemoved] = useState<RemovedGift>();
  const addButton = useRef<HTMLButtonElement>(null);
  const { gifts, owner } = list;
  const full = gifts.length >= giftLimit;
  const empty = gifts.length === 0;

  useLayoutEffect(() => {
    if (
      focus &&
      (document.activeElement === focus.from ||
        document.activeElement === document.body)
    ) {
      document.getElementById(focus.id)?.focus();
    }
  }, [focus]);

  const move = useCallback(
    async (gift: Gift, direction: -1 | 1, button: HTMLButtonElement) => {
      const wasFocused = document.activeElement === button;
      const result = await moveGift(gift.id, direction);
      if (result) {
        setAnnouncement(
          `${gift.name}, posición ${result.position} de ${result.total}.`
        );
      }
      if (wasFocused) {
        setFocus({ from: button, id: button.id });
      }
    },
    [moveGift]
  );

  const remove = useCallback(
    async (gift: Gift, button: HTMLButtonElement) => {
      const deletion = await removeGift(gift.id);
      if (deletion) {
        setRemoved(deletion);
        setAnnouncement(`Eliminaste ${deletion.gift.name}.`);
        setFocus({ from: button, id: "undo-gift" });
      }
    },
    [removeGift]
  );

  const undo = useCallback(
    async (event: MouseEvent<HTMLButtonElement>) => {
      const button = event.currentTarget;
      if (!removed) {
        return;
      }
      const result = await restoreGift(removed);
      if (result === "full") {
        setAnnouncement("La lista está llena.");
        setFocus({ from: button, id: "gift-list-title" });
        return;
      }
      setRemoved((current) => (current === removed ? undefined : current));
      if (result === "cleared") {
        setAnnouncement("La lista se limpió en otra pestaña.");
        setFocus({ from: button, id: "gift-list-title" });
        return;
      }
      setAnnouncement(`Recuperaste ${removed.gift.name}.`);
      setFocus({ from: button, id: removeGiftButtonId(removed.gift.id) });
    },
    [removed, restoreGift]
  );

  const clear = useCallback(async () => {
    await clearList();
    setRemoved(undefined);
    setAnnouncement("Limpiaste tu lista.");
  }, [clearList]);

  const changeOwner = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      saveOwner(event.target.value);
    },
    [saveOwner]
  );

  return (
    <main className="flex flex-1 flex-col items-center py-6 text-center">
      <p className="sr-only" role="status">
        {announcement}
      </p>
      {!!failed && (
        <p
          className="sticky top-2 z-10 mb-4 max-w-lg rounded-2xl border border-destructive bg-card px-5 py-3 font-bold text-destructive shadow-sm"
          role="alert"
        >
          No se pudo guardar la lista en este navegador. Si recargas, puedes
          perder los cambios.
        </p>
      )}
      <div className={empty ? "my-auto w-full pb-8" : "w-full"}>
        <h1
          className="font-black text-[clamp(2rem,10.6vw,4.25rem)] leading-[1.04] tracking-[-0.045em] sm:text-[min(6.4vw,4.25rem)]"
          id="gift-list-title"
          tabIndex={-1}
        >
          Mi lista de{" "}
          <span className="block text-primary sm:inline">
            regalos navideños
          </span>
        </h1>
        <p className="mt-3 text-balance font-semibold text-lg sm:text-2xl">
          Esta Navidad, que adivinen menos y acierten más.
        </p>
        {empty && (
          <>
            <Image
              alt="Papá Noel con tu lista junto al árbol de Navidad"
              className="mx-auto my-6 h-auto w-full max-w-[min(40rem,69svh)]"
              height={400}
              preload
              src="/navidad.svg"
              width={760}
            />
            <h2 className="font-black text-2xl tracking-tight sm:text-3xl">
              ¿Qué te gustaría recibir?
            </h2>
            <p className="mt-2 font-semibold text-muted-foreground">
              Agrega tu primer regalo para ver cómo quedará tu lista.
            </p>
          </>
        )}
        <div className="mx-auto mt-5 flex max-w-sm flex-col items-center justify-center gap-4 sm:max-w-none sm:flex-row">
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Tu nombre (opcional)</span>
            <UserRound
              aria-hidden="true"
              className="absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <input
              autoComplete="given-name"
              className="gift-input h-14 rounded-full pl-12"
              disabled={loading}
              maxLength={30}
              onChange={changeOwner}
              placeholder="Tu nombre (opcional)"
              value={owner}
            />
          </label>
          <GiftForm linkEntryDisabled={loading || full} onSave={saveGift}>
            <Button
              className="h-14 w-full rounded-full font-black text-lg shadow-[0_4px_0_#8a211d] has-[>svg]:px-8 motion-safe:active:translate-y-0.5 motion-safe:hover:-translate-y-0.5 sm:w-auto"
              disabled={loading || full}
              ref={addButton}
              type="button"
            >
              <Plus aria-hidden="true" className="size-6" strokeWidth={3} />
              Agregar manualmente
            </Button>
          </GiftForm>
        </div>
        {full && (
          <p className="mt-4 font-extrabold text-primary" role="status">
            Llegaste al límite de {giftLimit} regalos. Puedes seguir
            editándolos.
          </p>
        )}
        <div className="mt-4 flex min-h-11 items-center justify-center gap-2">
          {!failed && (
            <p className="flex items-center justify-center gap-2 font-semibold text-muted-foreground text-sm">
              <LockKeyhole aria-hidden="true" className="size-4 shrink-0" />
              Tu lista se guarda en este navegador.
            </p>
          )}
          <GiftListOptions
            addButton={addButton}
            onClear={clear}
            showClearOption={Boolean(owner || !empty || removed)}
          />
        </div>
        {!empty && <GiftPreview gifts={gifts} owner={owner} />}
      </div>
      {!empty && (
        <ol className="mt-10 grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {gifts.map((gift, index) => (
            <GiftCard
              first={index === 0}
              gift={gift}
              key={gift.id}
              last={index === gifts.length - 1}
              onMove={move}
              onRemove={remove}
              onSave={saveGift}
            />
          ))}
        </ol>
      )}
      {!!removed && (
        <div className="sticky bottom-4 z-20 mt-5 flex w-full max-w-md items-center justify-between gap-2 rounded-2xl border bg-card py-2 pr-2 pl-4 text-left shadow-lg">
          <p className="wrap-anywhere min-w-0 text-sm">
            Eliminaste <strong>{removed.gift.name}</strong>.
            {full && " La lista está llena."}
            {gifts.length === giftLimit - 1 &&
              " Queda un lugar para deshacer o agregar otro regalo."}
          </p>
          <Button
            className="h-11 rounded-xl font-extrabold"
            disabled={full}
            id="undo-gift"
            onClick={undo}
            type="button"
            variant="secondary"
          >
            <Undo2 aria-hidden="true" />
            Deshacer
          </Button>
        </div>
      )}
    </main>
  );
}
