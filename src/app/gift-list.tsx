"use client";

import {
  ExternalLink,
  LockKeyhole,
  Pencil,
  Plus,
  Store,
  UserRound,
} from "lucide-react";
import Image from "next/image";
import { type ChangeEvent, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { GiftForm } from "./gift-form";
import { type GiftDetails, useGiftList } from "./use-gift-list";

const giftLimit = 30;

export function GiftList() {
  const { failed, list, loading, save } = useGiftList();
  const { gifts, owner } = list;
  const full = gifts.length >= giftLimit;
  const empty = gifts.length === 0;

  const changeOwner = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      save({ gifts, owner: event.target.value });
    },
    [gifts, save]
  );

  const saveGift = useCallback(
    (details: GiftDetails, id?: string) => {
      if (id) {
        save({
          gifts: gifts.map((gift) =>
            gift.id === id ? { ...details, id } : gift
          ),
          owner,
        });
      } else if (!full) {
        save({
          gifts: [
            ...gifts,
            {
              ...details,
              id: crypto.getRandomValues(new Uint32Array(4)).join("-"),
            },
          ],
          owner,
        });
      }
    },
    [full, gifts, owner, save]
  );

  return (
    <main className="flex flex-1 flex-col items-center py-6 text-center">
      <div className={empty ? "my-auto w-full pb-8" : "w-full"}>
        <h1 className="font-black text-[clamp(2rem,10.6vw,4.25rem)] leading-[1.04] tracking-[-0.045em] sm:text-[min(6.4vw,4.25rem)]">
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
          <GiftForm onSave={saveGift}>
            <Button
              className="h-14 w-full rounded-full font-black text-lg shadow-[0_4px_0_#8a211d] has-[>svg]:px-8 motion-safe:active:translate-y-0.5 motion-safe:hover:-translate-y-0.5 sm:w-auto"
              disabled={loading || full}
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
        {failed ? (
          <p className="mt-5 font-bold text-destructive" role="alert">
            No se pudo guardar la lista en este navegador. Si recargas, perderás
            los cambios.
          </p>
        ) : (
          <p className="mt-5 flex items-center justify-center gap-2 font-semibold text-muted-foreground text-sm">
            <LockKeyhole aria-hidden="true" className="size-4 shrink-0" />
            Tu lista se guarda en este navegador.
          </p>
        )}
      </div>
      {!empty && (
        <ol className="mt-10 grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {gifts.map((gift) => (
            <li
              className="min-w-0 rounded-3xl border bg-card p-5 text-left shadow-sm"
              key={gift.id}
            >
              <div className="flex items-start justify-between">
                <Image
                  alt="Regalo navideño"
                  className="mb-4"
                  height={64}
                  src="/regalame.svg"
                  width={64}
                />
                <GiftForm gift={gift} onSave={saveGift}>
                  <Button
                    aria-label={`Editar ${gift.name}`}
                    className="size-11 rounded-full bg-accent/60"
                    size="icon"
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
                  className="mt-2 inline-flex items-center gap-2 font-extrabold text-primary hover:underline"
                  href={gift.link}
                  rel="noreferrer"
                  target="_blank"
                >
                  Enlace de compra
                  <ExternalLink aria-hidden="true" className="size-4" />
                </a>
              )}
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
