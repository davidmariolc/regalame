"use client";

import { ArrowLeft, ArrowRight, Check, Link2, Store } from "lucide-react";
import Image from "next/image";
import {
  type ChangeEvent,
  type ClipboardEvent,
  type ComponentProps,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
  useCallback,
  useId,
  useLayoutEffect,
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
import styles from "./gift-form.module.css";
import { isPurchaseLink, purchaseLinkError } from "./gift-import";
import { GiftLinkEntry } from "./gift-link-entry";
import { GiftPhotoField, useGiftPhoto } from "./gift-photo-field";
import { useGiftImport } from "./use-gift-import";
import type { Gift, GiftDetails, SaveGift, SaveProblem } from "./use-gift-list";

const steps = [
  { art: "bosque", field: "name", title: "¿Qué te haría ilusión?" },
  { art: "nochebuena", field: "description", title: "¿Cómo lo imaginas?" },
  { art: "clasica", field: "store", title: "¿Dónde lo venden?" },
];

const visibleCharacter = /[^\s\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}]/u;
const nameLimit = 60;
const storeLimit = 30;

function GiftInput({
  label,
  error,
  ...props
}: ComponentProps<"input"> & { label: string; error?: string }) {
  const id = useId();
  const Icon = props.type === "url" ? Link2 : Store;
  const isName = props.name === "name";
  return (
    <div className="grid gap-1">
      <label className={isName ? "sr-only" : undefined} htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        {!isName && (
          <Icon aria-hidden="true" className={styles.icon} size={17} />
        )}
        <input
          {...props}
          aria-describedby={error ? `${id}-error` : undefined}
          aria-invalid={!!error}
          className={styles.input}
          id={id}
        />
      </div>
      {!!error && (
        <p className="text-destructive text-sm" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function StepHeading({
  step,
  photo,
  name,
}: {
  step: number;
  photo?: string | null;
  name: string;
}) {
  const { art, title } = steps[step];
  return (
    <>
      {photo && step !== 1 ? (
        <Image
          alt="Foto del regalo"
          className="rounded-xl"
          height={96}
          src={photo}
          width={128}
        />
      ) : (
        <Image alt="" height={96} src={`/plantillas/${art}.webp`} width={96} />
      )}
      <h2>{title}</h2>
      {step > 0 && !!name && <p className={styles.summary}>{name}</p>}
    </>
  );
}

const saveMessages = {
  conflict:
    "Otra pestaña cambió el mismo dato. Puedes guardar tu versión como un regalo nuevo sin reemplazar la otra.",
  deleted:
    "Este regalo se eliminó en otra pestaña. Puedes guardarlo como nuevo.",
  full: "No se guardó el regalo. La lista llegó a 30 regalos. Libera un lugar en otra pestaña y vuelve a intentarlo.",
};

function GuideActions({
  problem,
  canSave,
  editing,
  last,
  saving,
}: {
  problem?: SaveProblem;
  canSave: boolean;
  editing: boolean;
  last: boolean;
  saving: boolean;
}) {
  const saveLabel = last ? "Guardar regalo" : "Guardar ahora";
  const editLabel = problem ? "Guardar como nuevo" : "Guardar cambios";
  const label = editing ? editLabel : saveLabel;
  return (
    <>
      {!!problem && (
        <p className="text-destructive text-sm" role="alert">
          {saveMessages[problem]}
        </p>
      )}
      {!last && (
        <Button
          className={styles.primary}
          disabled={saving}
          type="submit"
          value="next"
        >
          Continuar <ArrowRight aria-hidden="true" className="size-[18px]" />
        </Button>
      )}
      <div className={editing ? "flex flex-wrap items-center gap-2" : "grid"}>
        {!!editing && (
          <DialogClose asChild>
            <Button
              className="h-11 rounded-full font-extrabold"
              disabled={saving}
              type="button"
              variant="ghost"
            >
              Cancelar
            </Button>
          </DialogClose>
        )}
        <Button
          className={last ? styles.primary : styles.quick}
          disabled={!canSave}
          type="submit"
          variant={last ? "default" : "ghost"}
        >
          {!!last && !editing && (
            <Check aria-hidden="true" className="size-[18px]" />
          )}
          {label}
        </Button>
      </div>
    </>
  );
}

function validateGift(visibleName: string, visibleStore: string, link: string) {
  const hasName = visibleCharacter.test(visibleName);
  const nameError =
    (!hasName && "Escribe el nombre del regalo.") ||
    (visibleName.trim().length > nameLimit &&
      `Acorta el nombre a ${nameLimit} caracteres.`);
  const storeError =
    visibleStore.trim().length > storeLimit
      ? `Acorta el nombre de la tienda a ${storeLimit} caracteres.`
      : undefined;
  const linkInvalid = Boolean(link.trim()) && !isPurchaseLink(link.trim());

  return { linkInvalid, nameError, storeError };
}

function GiftFields({
  problem,
  gift,
  initialLink,
  onSave,
  saving,
}: {
  problem?: SaveProblem;
  gift?: Gift;
  initialLink: string;
  onSave: (details: GiftDetails) => Promise<void>;
  saving: boolean;
}) {
  const [position, setPosition] = useState({ field: steps[0].field, step: 0 });
  const { step } = position;
  const last = step === steps.length - 1;
  const [description, setDescription] = useState(gift?.description ?? "");
  const form = useRef<HTMLFormElement>(null);
  const [link, setLink] = useState(initialLink || gift?.link || "");
  const [name, setName] = useState(gift?.name);
  const [store, setStore] = useState(gift?.store || undefined);
  const [submitted, setSubmitted] = useState(false);
  const { cancelImport, imported, startImport } = useGiftImport(initialLink);
  const visibleName = name ?? imported.name ?? "";
  const visibleStore = store ?? imported.store ?? "";
  const { photo, photoBusy, photoError, uploadPhoto, pastePhoto, removePhoto } =
    useGiftPhoto(gift?.photo, imported.photo);
  const { nameError, storeError, linkInvalid } = validateGift(
    visibleName,
    visibleStore,
    link
  );
  const canSave = !(saving || photoBusy || imported.pending);

  const goTo = useCallback((index: number, field = steps[index].field) => {
    setPosition({ field, step: index });
  }, []);
  useLayoutEffect(() => {
    const input = form.current?.elements.namedItem(position.field);
    if (input instanceof HTMLElement) {
      input.focus();
    }
  }, [position]);
  const back = useCallback(() => goTo(step - 1), [goTo, step]);
  const reviewLink = useCallback(() => goTo(2, "link"), [goTo]);
  const changeDescription = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>) =>
      setDescription(event.target.value),
    []
  );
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
        if (initialLink) {
          startImport(pasted);
        }
      }
    },
    [initialLink, startImport]
  );

  const changeName = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setName(event.target.value);
  }, []);

  const changeStore = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setStore(event.target.value);
  }, []);

  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const advance =
        event.nativeEvent.submitter?.getAttribute("value") === "next";
      if (advance ? saving : !canSave) {
        return;
      }
      if (nameError && (step === 0 || !advance)) {
        setSubmitted(true);
        goTo(0);
        return;
      }
      if (advance) {
        goTo(step + 1);
        return;
      }
      if (storeError || linkInvalid) {
        setSubmitted(true);
        goTo(2, storeError ? "store" : "link");
        return;
      }
      await onSave({
        description: description.trim(),
        link: link.trim(),
        name: visibleName.trim(),
        photo: photo ?? undefined,
        store: visibleStore.trim(),
      });
    },
    [
      canSave,
      description,
      goTo,
      saving,
      step,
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
      className={styles.guide}
      noValidate
      onPaste={pastePhoto}
      onSubmit={submit}
      ref={form}
    >
      <header>
        {step > 0 && (
          <Button
            aria-label="Volver"
            className="absolute top-2 left-2 size-11 rounded-full"
            disabled={saving}
            onClick={back}
            type="button"
            variant="ghost"
          >
            <ArrowLeft className="size-5" />
          </Button>
        )}
        <p aria-live="polite">
          Paso {step + 1} de {steps.length}
        </p>
        <div aria-hidden="true" className={styles.progress}>
          {steps.map((item, index) => (
            <span data-filled={index <= step} key={item.art} />
          ))}
        </div>
      </header>
      <section className={styles.step} key={steps[step].art}>
        <StepHeading name={visibleName} photo={photo} step={step} />
        {step === 0 && (
          <>
            <GiftInput
              error={
                (visibleName.trim() || submitted) && nameError
                  ? nameError
                  : undefined
              }
              label="Nombre del regalo"
              maxLength={nameLimit}
              name="name"
              onChange={changeName}
              placeholder="Ej. Una bicicleta"
              required
              value={visibleName}
            />
            {!!initialLink && (
              <button
                className="min-h-9 justify-self-center text-secondary text-sm underline underline-offset-4"
                onClick={reviewLink}
                type="button"
              >
                Revisar enlace
              </button>
            )}
          </>
        )}
        {step === 1 && (
          <>
            <label className="grid gap-1">
              Descripción
              <textarea
                className={styles.input}
                maxLength={100}
                name="description"
                onChange={changeDescription}
                placeholder="Talla, color u otros detalles"
                rows={2}
                value={description}
              />
            </label>
            <GiftPhotoField
              onRemove={removePhoto}
              onUpload={uploadPhoto}
              photo={photo}
            />
          </>
        )}
        {!!last && (
          <>
            <GiftInput
              error={storeError}
              label="Tienda"
              maxLength={storeLimit}
              name="store"
              onChange={changeStore}
              placeholder="Nombre de la tienda"
              value={visibleStore}
            />
            <GiftInput
              error={submitted && linkInvalid ? purchaseLinkError : undefined}
              label="Enlace de compra (opcional)"
              name="link"
              onChange={changeLink}
              onPaste={pasteLink}
              placeholder="https://…"
              type="url"
              value={link}
            />
          </>
        )}
      </section>
      <p
        className="font-semibold text-muted-foreground text-sm empty:hidden"
        role="status"
      >
        {photoBusy ? "Preparando tu foto…" : imported.message}
        {!!imported.photoUnavailable &&
          !photo &&
          " No pudimos preparar la foto de la tienda. Puedes usar una foto local o la ilustración navideña."}
      </p>
      {!!photoError && (
        <p className="text-destructive text-sm" role="alert">
          {photoError}
        </p>
      )}
      <GuideActions
        canSave={canSave}
        editing={!!gift}
        last={last}
        problem={problem}
        saving={saving}
      />
    </form>
  );
}

export function GiftForm({
  editButton,
  onEndEdit,
  children,
  gift,
  linkEntryDisabled,
  onSave,
}: {
  children: ReactNode;
  gift?: Gift;
  linkEntryDisabled?: boolean;
  onSave: SaveGift;
  editButton: RefObject<HTMLButtonElement | null>;
  onEndEdit: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<SaveProblem | undefined>(undefined);
  const [creating, setCreating] = useState(false);
  const open = creating || !!gift;
  const [initialLink, setInitialLink] = useState("");
  const entry = useRef<HTMLInputElement>(null);
  const openFromLink = useCallback((link: string) => {
    setInitialLink(link);
    setCreating(true);
  }, []);

  const changeOpen = useCallback(
    (next: boolean) => {
      setProblem(undefined);
      if (next) {
        setInitialLink("");
      } else if (gift) {
        onEndEdit();
      }
      setCreating(next);
    },
    [gift, onEndEdit]
  );

  const save = useCallback(
    async (details: GiftDetails) => {
      setSaving(true);
      try {
        const issue = await onSave(details, problem ? undefined : gift);
        if (issue) {
          setProblem(issue);
        } else {
          changeOpen(false);
        }
      } finally {
        setSaving(false);
      }
    },
    [changeOpen, gift, onSave, problem]
  );

  const restoreEntryFocus = useCallback(
    (event: Event) => {
      const trigger = editButton.current;
      editButton.current = null;
      if (trigger?.isConnected) {
        event.preventDefault();
        trigger.focus();
        return;
      }
      if (initialLink && entry.current && !entry.current.disabled) {
        event.preventDefault();
        entry.current.focus();
      }
    },
    [editButton, initialLink]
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
        className="max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-md gap-0 overflow-y-auto overscroll-contain rounded-3xl border-0 bg-card p-[clamp(20px,4vw,32px)] shadow-2xl sm:max-w-md"
        onCloseAutoFocus={restoreEntryFocus}
      >
        <div className="sr-only">
          <DialogTitle>{gift ? "Editar regalo" : "Agregar regalo"}</DialogTitle>
          <DialogDescription>
            Solo necesitas el nombre del regalo.
          </DialogDescription>
        </div>
        {!!open && (
          <GiftFields
            gift={gift}
            initialLink={gift ? "" : initialLink}
            onSave={save}
            problem={problem}
            saving={saving}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
