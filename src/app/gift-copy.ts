import type { jsPDF as PdfDocument } from "jspdf";
import { copyHeight, copyWidth, giftListTitle } from "./gift-copy-page";
import { isPurchaseLink } from "./gift-import";
import {
  encodeCopyPage,
  prepareCopyPages,
  renderCopyPage,
} from "./render-gift-copy";

export type CopyFormat = "png" | "pdf";

export interface CopyFile {
  blob: Blob;
  label: string;
  name: string;
  pageNumber?: number;
}

interface GeneratedCopy {
  archive?: CopyFile;
  files: CopyFile[];
}

async function pdfDocument() {
  const { jsPDF } = await import("jspdf");
  return new jsPDF({
    compress: true,
    format: [copyWidth, copyHeight],
    hotfixes: ["px_scaling"],
    orientation: "portrait",
    unit: "px",
  });
}

function addPdfPage(
  pdf: PdfDocument,
  png: Uint8Array,
  page: HTMLElement,
  number: number
) {
  if (number > 1) {
    pdf.addPage([copyWidth, copyHeight], "portrait");
  }
  pdf.addImage(
    png,
    "PNG",
    0,
    0,
    copyWidth,
    copyHeight,
    `page-${number}`,
    "FAST"
  );

  const origin = page.getBoundingClientRect();
  for (const card of page.querySelectorAll<HTMLElement>(
    "[data-purchase-link]"
  )) {
    const link = card.dataset.purchaseLink ?? "";
    if (isPurchaseLink(link)) {
      const { x, y, width, height } = card.getBoundingClientRect();
      pdf.link(x - origin.x, y - origin.y, width, height, {
        url: new URL(link).href,
      });
    }
  }
}

export async function generateGiftCopy(
  format: CopyFormat,
  host: HTMLElement,
  signal: AbortSignal,
  onPage: (page: number) => void
): Promise<GeneratedCopy> {
  const [pdf] = await Promise.all([
    format === "pdf" ? pdfDocument() : undefined,
    prepareCopyPages(host, signal),
  ]);
  signal.throwIfAborted();

  const files: CopyFile[] = [];
  const articles = host.querySelectorAll("article");
  const count = articles.length;
  for (const [index, article] of articles.entries()) {
    onPage(index + 1);
    const canvas = renderCopyPage(article);
    // biome-ignore lint/performance/noAwaitInLoops: Solo se mantiene un lienzo a la vez.
    const blob = await encodeCopyPage(canvas);
    canvas.width = 0;
    signal.throwIfAborted();

    if (pdf) {
      const png = new Uint8Array(await blob.arrayBuffer());
      signal.throwIfAborted();
      addPdfPage(pdf, png, article, index + 1);
    } else {
      const number = index + 1;
      files.push({
        blob,
        label:
          count === 1 ? "Descargar PNG" : `Descargar PNG, página ${number}`,
        name: `regalitos-pagina-${String(number).padStart(2, "0")}.png`,
        pageNumber: count > 1 ? number : undefined,
      });
    }
  }

  if (pdf) {
    pdf.setProperties({ title: giftListTitle });
    return {
      files: [
        {
          blob: pdf.output("blob"),
          label: "Descargar PDF",
          name: "regalitos.pdf",
        },
      ],
    };
  }
  if (files.length > 1) {
    const [{ zipSync }, entries] = await Promise.all([
      import("fflate"),
      Promise.all(
        files.map(
          async ({ blob, name }) =>
            [name, new Uint8Array(await blob.arrayBuffer())] as const
        )
      ),
    ]);
    signal.throwIfAborted();
    const archive = zipSync(Object.fromEntries(entries), { level: 0 });
    return {
      archive: {
        blob: new Blob([archive], { type: "application/zip" }),
        label: "Descargar todos los PNG (ZIP)",
        name: "regalitos-paginas.zip",
      },
      files,
    };
  }
  return { files };
}
