import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { type MouseEvent, useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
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
  const [enlarged, setEnlarged] = useState(false);
  const scrollArea = useRef<HTMLElement>(null);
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
  const resetPage = useCallback((open: boolean) => {
    if (open) {
      setPage(0);
      setEnlarged(false);
    }
  }, []);
  const toggleSize = useCallback(() => {
    setEnlarged((currentSize) => !currentSize);
    scrollArea.current?.scrollTo(0, 0);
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
        className="flex max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] flex-col gap-3 overflow-y-auto rounded-3xl p-3 sm:max-w-[38rem] sm:p-5"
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
        <section
          aria-label="Página desplazable"
          className="min-h-[min(15rem,55dvh)] overflow-auto rounded-2xl bg-muted/70 p-1.5 sm:p-3"
          ref={scrollArea}
          tabIndex={enlarged ? 0 : undefined}
        >
          <GiftCopyPage
            enlarged={enlarged}
            gifts={pages[current]}
            number={current + 1}
            owner={owner}
            template={template}
            total={total}
          />
        </section>
        <div className="flex items-center justify-end gap-2">
          {total > 1 && (
            <nav
              aria-label="Páginas de la copia"
              className="grid flex-1 grid-cols-[1fr_auto_1fr] items-center gap-1"
            >
              <Button
                aria-disabled={current === 0}
                aria-label="Página anterior"
                className="size-11 justify-self-start rounded-full px-0 font-bold aria-disabled:opacity-50 sm:w-auto sm:px-3"
                onClick={navigate}
                value={-1}
                variant="ghost"
              >
                <ChevronLeft aria-hidden="true" />
                <span className="hidden sm:inline">Anterior</span>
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
                className="size-11 justify-self-end rounded-full px-0 font-bold aria-disabled:opacity-50 sm:w-auto sm:px-3"
                onClick={navigate}
                value={1}
                variant="ghost"
              >
                <span className="hidden sm:inline">Siguiente</span>
                <ChevronRight aria-hidden="true" />
              </Button>
            </nav>
          )}
          <Button
            aria-label={
              enlarged ? "Ajustar vista previa" : "Ampliar vista previa"
            }
            className="h-11 rounded-full font-bold"
            onClick={toggleSize}
            variant="outline"
          >
            {enlarged ? (
              <ZoomOut aria-hidden="true" />
            ) : (
              <ZoomIn aria-hidden="true" />
            )}
            <span className="max-[360px]:sr-only">
              {enlarged ? "Ajustar" : "Ampliar"}
            </span>
          </Button>
        </div>
        <GiftCopyControls
          key={template.id}
          owner={owner}
          pages={pages}
          template={template}
        />
      </DialogContent>
    </Dialog>
  );
}
