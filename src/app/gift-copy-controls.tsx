import { Download, Share2 } from "lucide-react";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { generateGiftCopy } from "./gift-copy";
import { GiftCopyPage, paginateGifts, type Template } from "./gift-copy-page";
import styles from "./gift-preview.module.css";
import type { Gift } from "./use-gift-list";

interface CopyPreparation {
  attempt: number;
  owner: string;
  pages: Gift[][];
  template: Template;
}

type Delivery = "share" | "sharing" | "shared" | "unavailable" | "failed";

type CopyState = { preparation: CopyPreparation } & (
  | { page: number; status: "working" }
  | { status: "failed" }
  | {
      delivery: Delivery;
      download: { name: string; url: string };
      files: File[];
      status: "ready";
    }
);

function canShareFiles(files: File[]) {
  return (
    typeof navigator.share === "function" &&
    navigator.canShare?.({ files }) === true
  );
}

const confettiColors = ["#bd302b", "#164e3f", "#efb53b", "#649eca"];
const confetti = Array.from({ length: 20 }, (_, index) => ({
  "--confetti-color": confettiColors[index % confettiColors.length],
  "--confetti-delay": `${(index % 5) * 65}ms`,
  "--confetti-turn": `${(index % 2 ? -1 : 1) * (160 + index * 23)}deg`,
  "--confetti-x": `${5 + index * 4.7}%`,
}));

export function GiftCopyControls({
  gifts,
  owner,
  template,
}: {
  gifts: Gift[];
  owner: string;
  template: Template;
}) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<CopyState | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const preparation = useMemo(
    () => ({ attempt, owner, pages: paginateGifts(gifts), template }),
    [attempt, gifts, owner, template]
  );
  const copy = state?.preparation === preparation ? state : null;
  const preparing = !copy || copy.status === "working";
  const delivery = copy?.status === "ready" ? copy.delivery : undefined;
  const downloading = delivery === "unavailable" || delivery === "failed";

  useEffect(() => {
    const capture = host.current;
    if (!capture) {
      return;
    }
    const controller = new AbortController();
    let downloadUrl: string | undefined;

    async function prepare(element: HTMLElement) {
      try {
        const { archive, files } = await generateGiftCopy(
          "png",
          element,
          controller.signal,
          (pageNumber) =>
            setState({ page: pageNumber, preparation, status: "working" })
        );
        controller.signal.throwIfAborted();
        const download = archive ?? files[0];
        if (!download) {
          throw new Error("La copia está vacía");
        }
        const images = files.map(
          ({ blob, name }) => new File([blob], name, { type: blob.type })
        );
        const shareSupported = canShareFiles(images);
        downloadUrl = URL.createObjectURL(download.blob);
        setState({
          delivery: shareSupported ? "share" : "unavailable",
          download: { name: download.name, url: downloadUrl },
          files: images,
          preparation,
          status: "ready",
        });
      } catch {
        if (!controller.signal.aborted) {
          setState({ preparation, status: "failed" });
        }
      }
    }

    prepare(capture);
    return () => {
      controller.abort();
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [preparation]);

  const deliver = useCallback(async () => {
    if (copy?.status === "failed") {
      setAttempt((previousAttempt) => previousAttempt + 1);
      return;
    }
    if (copy?.status !== "ready" || copy.delivery === "sharing") {
      return;
    }
    if (downloading) {
      const link = document.createElement("a");
      link.href = copy.download.url;
      link.download = copy.download.name;
      link.click();
      return;
    }
    if (!canShareFiles(copy.files)) {
      setState({ ...copy, delivery: "unavailable" });
      return;
    }

    setState({ ...copy, delivery: "sharing" });
    let result: Delivery = "shared";
    try {
      // The PNGs are ready so this click can open the native share menu.
      await navigator.share({ files: copy.files });
    } catch (error) {
      result =
        error instanceof DOMException && error.name === "AbortError"
          ? "share"
          : "failed";
    }
    setState((latest) =>
      latest?.preparation === preparation
        ? { ...copy, delivery: result }
        : latest
    );
  }, [copy, downloading, preparation]);

  const page = copy?.status === "working" ? copy.page : 0;
  const total = preparation.pages.length;

  return (
    <section
      aria-label="Compartir o descargar la copia"
      className={styles.delivery}
    >
      <Button
        aria-disabled={preparing || delivery === "sharing"}
        className="h-12 w-full rounded-full font-black text-[15px] aria-disabled:opacity-50 motion-reduce:transition-none"
        onClick={deliver}
        type="button"
        variant="secondary"
      >
        {downloading ? (
          <Download aria-hidden="true" />
        ) : (
          <Share2 aria-hidden="true" />
        )}
        {downloading ? "Descargar mi lista" : "Compartir Mi lista"}
      </Button>
      {preparing ? (
        <p className="mt-2 text-center font-semibold text-xs" role="status">
          {page
            ? `Preparando la lista · Página ${page} de ${total}`
            : "Preparando la lista…"}
        </p>
      ) : null}
      {downloading ? (
        <p className="mt-2 text-center font-semibold text-xs" role="status">
          {delivery === "unavailable"
            ? "Este dispositivo no puede compartir estos archivos. Puedes descargar la copia."
            : "No se pudo compartir la copia. Puedes descargarla."}
        </p>
      ) : null}
      {copy?.status === "failed" && (
        <p
          className="mt-2 text-center font-bold text-destructive text-sm"
          role="alert"
        >
          No se pudo preparar la copia. Vuelve a pulsar «Compartir Mi lista».
        </p>
      )}
      {delivery === "shared" && (
        <div aria-hidden="true" className={styles.confetti}>
          {confetti.map((piece) => (
            <span key={piece["--confetti-x"]} style={piece as CSSProperties} />
          ))}
        </div>
      )}
      {preparing &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            aria-hidden="true"
            className={styles.capture}
            inert
            key={`${preparation.template.id}-${preparation.attempt}`}
            ref={host}
          >
            {preparation.pages.map((pageGifts, index) => (
              <GiftCopyPage
                capture
                gifts={pageGifts}
                key={pageGifts[0].id}
                number={index + 1}
                owner={preparation.owner}
                template={preparation.template}
                total={total}
              />
            ))}
          </div>,
          document.body
        )}
    </section>
  );
}
