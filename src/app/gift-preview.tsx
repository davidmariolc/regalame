import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Maximize2,
  Minimize2,
} from "lucide-react";
import Image from "next/image";
import { type MouseEvent, useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { GiftCopyControls } from "./gift-copy-controls";
import {
  GiftCopyPage,
  paginateGifts,
  type Template,
  templates,
} from "./gift-copy-page";
import styles from "./gift-preview.module.css";
import type { Gift } from "./use-gift-list";

export function GiftPreview({
  gifts,
  owner,
}: {
  gifts: Gift[];
  owner: string;
}) {
  const [template, setTemplate] = useState<Template>(templates[0]);
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const scrollArea = useRef<HTMLElement>(null);
  const zoomButton = useRef<HTMLButtonElement>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const pages = paginateGifts(gifts);
  const total = pages.length;
  const current = Math.min(page, total - 1);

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
  const toggleZoom = useCallback(() => {
    scrollArea.current?.scrollTo(0, 0);
    setExpanded((value) => !value);
  }, []);
  const handleEscape = useCallback(
    (event: KeyboardEvent) => {
      if (expanded) {
        event.preventDefault();
        zoomButton.current?.focus();
        toggleZoom();
      }
    },
    [expanded, toggleZoom]
  );
  const resetPreview = useCallback((open: boolean) => {
    if (open) {
      setPage(0);
      setExpanded(false);
    }
  }, []);

  return (
    <Dialog onOpenChange={resetPreview}>
      <DialogTrigger asChild>
        <Button
          className="mt-3 h-12 rounded-full px-6 font-extrabold text-base"
          variant="secondary"
        >
          <Eye aria-hidden="true" />
          Ver mi lista de regalos
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className={styles.preview}
        data-expanded={expanded}
        onEscapeKeyDown={handleEscape}
        overlayClassName="bg-[#0e292277] backdrop-blur-[5px]"
        showCloseButton={false}
      >
        <header className={styles.heading}>
          <DialogClose
            aria-label="Volver al editor"
            className={styles.back}
            title="Volver al editor"
          >
            <ArrowLeft aria-hidden="true" size={19} />
            <span>Volver al editor</span>
          </DialogClose>
          <DialogTitle className={styles.previewTitle}>
            Vista previa
          </DialogTitle>
          <p className={styles.count}>
            {gifts.length} {gifts.length === 1 ? "regalo" : "regalos"} · {total}{" "}
            {total === 1 ? "página" : "páginas"}
          </p>
        </header>
        <div className={styles.board}>
          <section
            aria-label="Página desplazable"
            className={styles.viewport}
            ref={scrollArea}
            tabIndex={expanded ? 0 : undefined}
          >
            <GiftCopyPage
              gifts={pages[current]}
              key={attempt}
              number={current + 1}
              owner={owner}
              template={template}
              total={total}
            />
          </section>
          <div className={styles.tools}>
            <button
              aria-label={expanded ? "Reducir vista" : "Ampliar vista previa"}
              className={styles.zoom}
              onClick={toggleZoom}
              ref={zoomButton}
              title={expanded ? "Reducir vista" : "Ampliar vista previa"}
              type="button"
            >
              {expanded ? (
                <>
                  <Minimize2 aria-hidden="true" size={17} /> Reducir vista
                </>
              ) : (
                <Maximize2 aria-hidden="true" size={17} />
              )}
            </button>
            {total > 1 && (
              <nav aria-label="Páginas de la copia" className={styles.paging}>
                <button
                  aria-disabled={current === 0}
                  aria-label="Página anterior"
                  onClick={navigate}
                  type="button"
                  value={-1}
                >
                  <ChevronLeft aria-hidden="true" size={19} />
                </button>
                <p role="status">
                  Página {current + 1} de {total}
                </p>
                <button
                  aria-disabled={current === total - 1}
                  aria-label="Página siguiente"
                  onClick={navigate}
                  type="button"
                  value={1}
                >
                  <ChevronRight aria-hidden="true" size={19} />
                </button>
              </nav>
            )}
          </div>
        </div>
        <fieldset className={styles.options}>
          <legend>Plantilla navideña</legend>
          {templates.map((option) => (
            <button
              aria-pressed={option.id === template.id}
              className={styles.templateButton}
              data-template={option.id}
              key={option.id}
              onClick={selectTemplate}
              type="button"
              value={option.id}
            >
              <Image
                alt=""
                height={72}
                key={attempt}
                src={`/plantillas/${option.id}.webp`}
                width={72}
              />
              {option.name}
              <span aria-hidden="true" className={styles.palette}>
                <i />
                <i />
                <i />
              </span>
              <span aria-hidden="true" className={styles.tick}>
                {option.id === template.id && (
                  <Check size={14} strokeWidth={3} />
                )}
              </span>
            </button>
          ))}
        </fieldset>
        <GiftCopyControls
          attempt={attempt}
          gifts={gifts}
          onRetry={retry}
          owner={owner}
          template={template}
        />
      </DialogContent>
    </Dialog>
  );
}
