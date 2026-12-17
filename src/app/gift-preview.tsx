import { ArrowLeft, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import {
  type CSSProperties,
  type MouseEvent,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import styles from "./gift-preview.module.css";
import type { Gift } from "./use-gift-list";

const templates = [
  { character: "Papá Noel", id: "clasica", name: "Clásica" },
  { character: "Reno", id: "bosque", name: "Bosque" },
  { character: "Muñeco de nieve", id: "nochebuena", name: "Nochebuena" },
] as const;
type Template = (typeof templates)[number];

const giftsPerPage = 6;
const snowflakes = [
  { left: "9%", top: "14%" },
  { left: "85%", top: "24%" },
  { left: "13%", top: "72%" },
  { left: "83%", top: "76%" },
];

function PreviewGift({ gift }: { gift: Gift }) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const textSlot = useRef<HTMLDivElement>(null);
  const textContent = useRef<HTMLDivElement>(null);
  const photo = failedPhoto === gift.photo ? undefined : gift.photo;
  const useIllustration = useCallback(() => setFailedPhoto(photo), [photo]);

  useLayoutEffect(() => {
    const slot = textSlot.current;
    const content = textContent.current;
    if (!(slot && content)) {
      return;
    }
    const fit = () => {
      // Fit the longest names and descriptions inside the fixed 4:5 page.
      slot.style.removeProperty("--type-scale");
      for (
        let percent = 95;
        slot.scrollHeight > slot.clientHeight && percent >= 40;
        percent -= 5
      ) {
        slot.style.setProperty("--type-scale", String(percent / 100));
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(slot);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <li className={styles.gift}>
      <div className={styles.photo}>
        <Image
          alt={photo ? "Foto del regalo" : "Regalo navideño"}
          className={photo ? styles.giftImage : styles.giftIllustration}
          fill
          onError={useIllustration}
          src={photo ?? "/regalame.svg"}
        />
      </div>
      <div className={styles.giftText} ref={textSlot}>
        <div ref={textContent}>
          <h3 className={styles.giftName}>{gift.name}</h3>
          {!!gift.description && (
            <p className={styles.giftDescription}>{gift.description}</p>
          )}
          {!!gift.store && <p className={styles.giftStore}>{gift.store}</p>}
        </div>
      </div>
    </li>
  );
}

function PreviewPage({
  gifts,
  number,
  owner,
  template,
  total,
}: {
  gifts: Gift[];
  number: number;
  owner: string;
  template: Template;
  total: number;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <article
      aria-label="Copia de la lista"
      className={styles.paper}
      data-template={template.id}
    >
      <div className={styles.sheet}>
        <header className={styles.header}>
          <div>
            <h2 className={styles.title}>
              Mi lista de <span>regalos navideños</span>
            </h2>
            {!!owner.trim() && (
              <p className={styles.signature}>Con cariño, {owner.trim()}</p>
            )}
          </div>
          <div className={styles.illustration}>
            <motion.div
              animate={
                reduceMotion
                  ? undefined
                  : { opacity: 1, rotate: [0, -6, 4, 0], y: [0, -3, 0] }
              }
              className={styles.character}
              initial={reduceMotion ? false : { opacity: 0.25 }}
              key={template.id}
              transition={{ duration: 0.65 }}
            >
              <Image
                alt={template.character}
                fill
                src={`/plantillas/${template.id}.webp`}
              />
            </motion.div>
            {snowflakes.map((position, index) => (
              <motion.span
                animate={
                  reduceMotion
                    ? undefined
                    : { opacity: [0.35, 0.75, 0.35], y: [0, 5, 0] }
                }
                aria-hidden="true"
                className={styles.snowflake}
                key={position.left + position.top}
                style={position}
                transition={{ delay: index * 0.25, duration: 1.6, repeat: 1 }}
              >
                ❄︎
              </motion.span>
            ))}
          </div>
        </header>
        <ol
          className={styles.gifts}
          data-sparse={gifts.length <= 2}
          // Safari removes list semantics when list-style is none.
          // biome-ignore lint/a11y/noRedundantRoles: Se conserva la semántica de lista en Safari.
          role="list"
          style={{ "--rows": Math.ceil(gifts.length / 2) } as CSSProperties}
        >
          {gifts.map((gift) => (
            <PreviewGift gift={gift} key={gift.id} />
          ))}
        </ol>
        <footer className={styles.footer}>
          <span>Regálame</span>
          {total > 1 && (
            <span>
              {number} / {total}
            </span>
          )}
        </footer>
      </div>
    </article>
  );
}

export function GiftPreview({
  gifts,
  owner,
}: {
  gifts: Gift[];
  owner: string;
}) {
  const [template, setTemplate] = useState<Template>(templates[0]);
  const [page, setPage] = useState(0);
  const scrollArea = useRef<HTMLDivElement>(null);
  const total = Math.ceil(gifts.length / giftsPerPage);
  const current = Math.min(page, total - 1);
  const firstGift = current * giftsPerPage;

  const navigate = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const target = current + Number(event.currentTarget.value);
      if (target >= 0 && target < total) {
        setPage(target);
        scrollArea.current?.scrollTo(0, 0);
      }
    },
    [current, total]
  );
  const selectTemplate = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const selected = templates.find(
      ({ id }) => id === event.currentTarget.value
    );
    if (selected) {
      setTemplate(selected);
    }
  }, []);
  const resetPage = useCallback((open: boolean) => {
    if (open) {
      setPage(0);
    }
  }, []);

  return (
    <Dialog onOpenChange={resetPage}>
      <DialogTrigger asChild>
        <Button
          className="mt-3 h-12 rounded-full px-6 font-extrabold text-base"
          variant="secondary"
        >
          <Eye aria-hidden="true" />
          Vista previa
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] flex-col gap-3 rounded-3xl p-3 sm:max-w-[38rem] sm:p-5"
        showCloseButton={false}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <DialogTitle className="font-black text-xl tracking-tight sm:text-2xl">
            Vista previa
          </DialogTitle>
          <DialogClose asChild>
            <Button
              className="h-11 rounded-full px-3 font-bold"
              variant="ghost"
            >
              <ArrowLeft aria-hidden="true" />
              Volver al editor
            </Button>
          </DialogClose>
        </div>
        <fieldset className="grid min-w-0 grid-cols-3 gap-1.5 sm:gap-2">
          <legend className="sr-only">Plantilla navideña</legend>
          {templates.map((option) => (
            <Button
              aria-pressed={option.id === template.id}
              className={cn(
                styles.templateButton,
                "h-11 min-w-0 gap-1.5 rounded-full px-1.5 font-extrabold text-xs sm:gap-2 sm:text-sm"
              )}
              data-template={option.id}
              key={option.id}
              onClick={selectTemplate}
              value={option.id}
              variant="outline"
            >
              <span aria-hidden="true" className={styles.swatch} />
              {option.name}
            </Button>
          ))}
        </fieldset>
        <div
          className="min-h-0 overflow-auto rounded-2xl bg-muted/70 p-1.5 sm:p-3"
          ref={scrollArea}
        >
          <PreviewPage
            gifts={gifts.slice(firstGift, firstGift + giftsPerPage)}
            number={current + 1}
            owner={owner}
            template={template}
            total={total}
          />
        </div>
        {total > 1 && (
          <nav
            aria-label="Páginas de la copia"
            className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5"
          >
            <Button
              aria-disabled={current === 0}
              aria-label="Página anterior"
              className="h-11 justify-self-start rounded-full px-2 font-bold aria-disabled:opacity-50 sm:px-3"
              onClick={navigate}
              value={-1}
              variant="ghost"
            >
              <ChevronLeft aria-hidden="true" />
              Anterior
            </Button>
            <p
              className="text-center font-extrabold text-sm tabular-nums"
              role="status"
            >
              Página {current + 1} de {total}
            </p>
            <Button
              aria-disabled={current === total - 1}
              aria-label="Página siguiente"
              className="h-11 justify-self-end rounded-full px-2 font-bold aria-disabled:opacity-50 sm:px-3"
              onClick={navigate}
              value={1}
              variant="ghost"
            >
              Siguiente
              <ChevronRight aria-hidden="true" />
            </Button>
          </nav>
        )}
      </DialogContent>
    </Dialog>
  );
}
