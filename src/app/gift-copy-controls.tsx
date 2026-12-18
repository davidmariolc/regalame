import { Download, Share2 } from "lucide-react";
import {
  type CSSProperties,
  type MouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { Button } from "@/components/ui/button";
import { type CopyFile, type CopyFormat, generateGiftCopy } from "./gift-copy";
import { GiftCopyPage, paginateGifts, type Template } from "./gift-copy-page";
import { GiftLinksButton } from "./gift-links-button";
import styles from "./gift-preview.module.css";
import type { Gift } from "./use-gift-list";

interface CopySnapshot {
  gifts: Gift[];
  owner: string;
  template: Template;
}

type DownloadFile = Omit<CopyFile, "blob"> & { url: string };

type ExportState =
  | { status: "idle" }
  | {
      format: CopyFormat;
      page: number;
      snapshot: CopySnapshot & { container: HTMLElement; pages: Gift[][] };
      status: "working";
    }
  | { status: "failed" }
  | {
      downloads: DownloadFile[];
      files: File[];
      format: CopyFormat;
      snapshot: CopySnapshot;
      status: "ready";
    };

function revokeDownloads(files: DownloadFile[]) {
  for (const file of files) {
    URL.revokeObjectURL(file.url);
  }
}

function CopyDelivery({
  downloads,
  files,
  format,
}: {
  downloads: DownloadFile[];
  files: File[];
  format: CopyFormat;
}) {
  const [status, setStatus] = useState<
    "idle" | "sharing" | "unavailable" | "failed"
  >("idle");

  const share = useCallback(async () => {
    if (status === "sharing") {
      return;
    }
    try {
      if (
        typeof navigator.share !== "function" ||
        !navigator.canShare?.({ files })
      ) {
        setStatus("unavailable");
        return;
      }
      setStatus("sharing");
      // The files are already generated, so this click can open the native menu.
      await navigator.share({ files });
      setStatus("idle");
    } catch (error) {
      setStatus(
        error instanceof DOMException && error.name === "AbortError"
          ? "idle"
          : "failed"
      );
    }
  }, [files, status]);

  return (
    <div className="mt-2 text-center">
      <p className="text-sm" role="status">
        {status === "unavailable" &&
          "Este dispositivo no puede compartir estos archivos. Puedes descargar la copia."}
        {status === "failed" &&
          "No se pudo compartir la copia. Puedes descargarla."}
      </p>
      <div className="flex flex-wrap justify-center gap-1">
        <Button
          aria-disabled={status === "sharing"}
          className="h-11 rounded-full font-extrabold aria-disabled:opacity-50 motion-reduce:transition-none"
          onClick={share}
          type="button"
        >
          <Share2 aria-hidden="true" />
          Compartir {format.toUpperCase()}
        </Button>
        {downloads.map((file) => (
          <Button
            asChild
            className="h-11 rounded-full font-bold"
            key={file.name}
            variant={file.pageNumber ? "link" : "outline"}
          >
            <a aria-label={file.label} download={file.name} href={file.url}>
              {file.pageNumber ? (
                `Página ${file.pageNumber}`
              ) : (
                <>
                  <Download aria-hidden="true" />
                  {file.label}
                </>
              )}
            </a>
          </Button>
        ))}
      </div>
    </div>
  );
}

const confettiColors = ["#bd302b", "#164e3f", "#efb53b", "#649eca"];
const confetti = Array.from({ length: 20 }, (_, index) => ({
  "--confetti-color": confettiColors[index % confettiColors.length],
  "--confetti-delay": `${(index % 5) * 65}ms`,
  "--confetti-turn": `${(index % 2 ? -1 : 1) * (160 + index * 23)}deg`,
  "--confetti-x": `${5 + index * 4.7}%`,
}));

export function GiftCopyControls({ gifts, owner, template }: CopySnapshot) {
  const [state, setState] = useState<ExportState>({ status: "idle" });
  const host = useRef<HTMLDivElement>(null);
  const activeExport = useRef<AbortController>(null);
  const downloads = useRef<DownloadFile[]>([]);
  const ready =
    state.status === "ready" &&
    state.snapshot.gifts === gifts &&
    state.snapshot.owner === owner &&
    state.snapshot.template === template;

  useEffect(
    () => () => {
      activeExport.current?.abort();
      revokeDownloads(downloads.current);
    },
    []
  );

  const generate = useCallback(
    async (event: MouseEvent<HTMLButtonElement>) => {
      if (activeExport.current) {
        return;
      }
      const format = event.currentTarget.value === "pdf" ? "pdf" : "png";
      const controller = new AbortController();
      activeExport.current = controller;
      revokeDownloads(downloads.current);
      downloads.current = [];
      const snapshot = { gifts, owner, template };
      const capture = {
        ...snapshot,
        container: document.body,
        pages: paginateGifts(gifts),
      };
      flushSync(() => {
        setState({ format, page: 0, snapshot: capture, status: "working" });
      });

      try {
        if (!host.current) {
          throw new Error("No se pudieron preparar las páginas");
        }
        const { archive, files } = await generateGiftCopy(
          format,
          host.current,
          controller.signal,
          (page) =>
            setState({ format, page, snapshot: capture, status: "working" })
        );
        controller.signal.throwIfAborted();
        for (const { blob, ...file } of archive ? [archive, ...files] : files) {
          downloads.current.push({
            ...file,
            url: URL.createObjectURL(blob),
          });
        }
        setState({
          downloads: downloads.current,
          files: files.map(
            ({ blob, name }) => new File([blob], name, { type: blob.type })
          ),
          format,
          snapshot,
          status: "ready",
        });
      } catch {
        if (!controller.signal.aborted) {
          revokeDownloads(downloads.current);
          downloads.current = [];
          setState({ status: "failed" });
        }
      } finally {
        activeExport.current = null;
      }
    },
    [gifts, owner, template]
  );

  return (
    <section
      aria-label="Compartir o descargar la copia"
      className="shrink-0 border-t pt-3"
    >
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Button
          aria-disabled={state.status === "working"}
          className="h-11 rounded-full font-extrabold aria-disabled:opacity-50"
          onClick={generate}
          type="button"
          value="png"
          variant="secondary"
        >
          Generar PNG
        </Button>
        <Button
          aria-disabled={state.status === "working"}
          className="h-11 rounded-full font-extrabold aria-disabled:opacity-50"
          onClick={generate}
          type="button"
          value="pdf"
        >
          Generar PDF
        </Button>
        <GiftLinksButton gifts={gifts} />
      </div>
      {state.status === "working" && (
        <p className="mt-2 text-center font-semibold text-sm" role="status">
          {state.page
            ? `Generando ${state.format.toUpperCase()} · Página ${state.page} de ${state.snapshot.pages.length}`
            : "Preparando las páginas…"}
        </p>
      )}
      {state.status === "failed" && (
        <p
          className="mt-2 text-center font-bold text-destructive text-sm"
          role="alert"
        >
          No se pudo generar la copia. Elige PNG o PDF para reintentar.
        </p>
      )}
      {ready ? (
        <>
          <p className="sr-only" role="status">
            Tu copia está lista para compartir o descargar.
          </p>
          <CopyDelivery
            downloads={state.downloads}
            files={state.files}
            format={state.format}
          />
          <div aria-hidden="true" className={styles.confetti}>
            {confetti.map((piece) => (
              <span
                key={piece["--confetti-x"]}
                style={piece as CSSProperties}
              />
            ))}
          </div>
        </>
      ) : null}
      {state.status === "working" &&
        createPortal(
          <div aria-hidden="true" className={styles.capture} inert ref={host}>
            {state.snapshot.pages.map((pageGifts, index) => (
              <GiftCopyPage
                capture
                gifts={pageGifts}
                key={pageGifts[0].id}
                number={index + 1}
                owner={state.snapshot.owner}
                template={state.snapshot.template}
                total={state.snapshot.pages.length}
              />
            ))}
          </div>,
          state.snapshot.container
        )}
    </section>
  );
}
