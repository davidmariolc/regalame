"use client";

import {
  Heart,
  Link2,
  LockKeyhole,
  PenLine,
  Snowflake,
  Undo2,
} from "lucide-react";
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
import styles from "./gift-letter.module.css";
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
    dismissDraft,
    draft,
    failed,
    list,
    loading,
    moveGift,
    removeGift,
    restoreGift,
    saveGift,
    saveOwner,
  } = useGiftList();
  const [editing, setEditing] = useState<Gift>();
  const editButton = useRef<HTMLButtonElement | null>(null);
  const edit = useCallback((gift: Gift, button: HTMLButtonElement) => {
    editButton.current = button;
    setEditing(gift);
  }, []);
  const endEdit = useCallback(() => setEditing(undefined), []);
  const [announcement, setAnnouncement] = useState("");
  const [focus, setFocus] = useState<
    { from: HTMLButtonElement; id: string } | undefined
  >(undefined);
  const [removed, setRemoved] = useState<RemovedGift>();
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggleOptions = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const id = event.currentTarget.value;
    setExpanded((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]
    );
  }, []);
  const [enteringLink, setEnteringLink] = useState(false);
  const toggleLink = useCallback(
    () => setEnteringLink((active) => !active),
    []
  );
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
        setExpanded((ids) => ids.filter((id) => id !== gift.id));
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
      setExpanded((ids) => [...ids, removed.gift.id]);
      setAnnouncement(`Recuperaste ${removed.gift.name}.`);
      setFocus({ from: button, id: removeGiftButtonId(removed.gift.id) });
    },
    [removed, restoreGift]
  );

  const clear = useCallback(async () => {
    await clearList();
    setEnteringLink(false);
    setRemoved(undefined);
    setExpanded([]);
    setAnnouncement("Limpiaste tu lista.");
  }, [clearList]);

  const [recovering, setRecovering] = useState(false);
  const recoverDraft = useCallback(async () => {
    if (!draft || recovering) {
      return;
    }
    setRecovering(true);
    try {
      if (!(await saveGift(draft))) {
        dismissDraft(draft);
      }
    } finally {
      setRecovering(false);
    }
  }, [dismissDraft, draft, recovering, saveGift]);
  const discardDraft = useCallback(() => {
    if (draft) {
      dismissDraft(draft);
    }
  }, [dismissDraft, draft]);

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
      {!!draft && (
        <div className="mb-4 max-w-lg rounded-2xl border border-destructive bg-card px-5 py-3 font-bold">
          <p className="wrap-anywhere" role="alert">
            La lista cambió en otra pestaña. Tu borrador «{draft.name}» se
            perderá si recargas.
          </p>
          {full && <p>Libera un lugar para guardar el borrador.</p>}
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Button
              disabled={full || recovering}
              onClick={recoverDraft}
              type="button"
            >
              Guardar como nuevo
            </Button>
            <Button
              disabled={recovering}
              onClick={discardDraft}
              type="button"
              variant="ghost"
            >
              Descartar borrador
            </Button>
          </div>
        </div>
      )}
      <div className={empty ? "my-auto w-full pb-8" : "w-full"}>
        <section className={styles.letter}>
          <div aria-hidden="true" className={styles.stamp}>
            <Image
              alt=""
              height={94}
              loading="eager"
              src="/plantillas/clasica.webp"
              width={94}
            />
            <div className={styles.postmark}>
              POLO NORTE
              <Snowflake size={20} />
              DIC · 25
            </div>
          </div>

          <h1 id="gift-list-title" tabIndex={-1}>
            Querido <br />
            <em>Papá Noel,</em>
          </h1>
          <p>Esta Navidad me encantaría recibir…</p>
          <div className={styles.actions}>
            <GiftForm
              editButton={editButton}
              gift={editing}
              linkEntryDisabled={enteringLink ? loading || full : undefined}
              onEndEdit={endEdit}
              onSave={saveGift}
            >
              <Button
                className={`${styles.add} h-auto min-h-13 whitespace-normal rounded-2xl font-black text-base shadow-[0_3px_0_#8d2721] transition-transform motion-safe:active:scale-[0.97] motion-safe:hover:-translate-y-0.5 sm:text-[17px]`}
                disabled={loading || full}
                hidden={enteringLink}
                ref={addButton}
                type="button"
              >
                <PenLine aria-hidden="true" className="size-5" />
                {empty ? "Anotar mi primer regalo" : "Anotar otro regalo"}
              </Button>
            </GiftForm>
            <Button
              className={`${styles.toggle} font-extrabold text-[15px] transition-transform hover:bg-transparent has-[>svg]:px-0 motion-safe:active:scale-[0.97] motion-safe:hover:-translate-y-0.5`}
              disabled={loading || full}
              onClick={toggleLink}
              type="button"
              variant="ghost"
            >
              {enteringLink ? (
                <>
                  <PenLine aria-hidden="true" className="size-4" />
                  Escribir a mano
                </>
              ) : (
                <>
                  <Link2 aria-hidden="true" className="size-5" />
                  Pegar un enlace
                </>
              )}
            </Button>
          </div>
          <div className={styles.signature}>
            <span>
              Con cariño,{" "}
              <Heart aria-hidden="true" fill="currentColor" size={16} />
            </span>
            <input
              aria-label="Tu nombre (opcional)"
              autoComplete="given-name"
              className="h-11 w-full min-w-0 border-muted-foreground/50 border-b font-bold text-base placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 sm:max-w-[270px]"
              disabled={loading}
              maxLength={30}
              onChange={changeOwner}
              placeholder="Tu nombre (opcional)"
              value={owner}
            />
          </div>
        </section>
        {full && (
          <p className="mt-4 font-extrabold text-primary" role="status">
            Llegaste al límite de {giftLimit} regalos. Puedes seguir
            editándolos.
          </p>
        )}
        <div className="mt-4 flex min-h-11 items-center justify-center gap-2">
          {!(failed || draft) && (
            <p className="flex items-center justify-center gap-2 font-semibold text-foreground/85 text-sm">
              <LockKeyhole aria-hidden="true" className="size-4 shrink-0" />
              Tu lista se guarda en este navegador.
            </p>
          )}
          <GiftListOptions
            addButton={addButton}
            onClear={clear}
            showClearOption={Boolean(owner || !empty || removed || draft)}
          />
        </div>
        {!empty && <GiftPreview gifts={gifts} owner={owner} />}
      </div>
      {!empty && (
        <ol className="mt-6 grid w-full gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {gifts.map((gift, index) => (
            <GiftCard
              expanded={expanded.includes(gift.id)}
              gift={gift}
              key={gift.id}
              last={index === gifts.length - 1}
              onEdit={edit}
              onMove={move}
              onRemove={remove}
              onToggle={toggleOptions}
              position={index + 1}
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
