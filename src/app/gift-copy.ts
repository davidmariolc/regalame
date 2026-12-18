import { copyHeight, copyWidth } from "./gift-copy-page";
import { isPurchaseLink } from "./gift-import";
import {
  encodeCopyPage,
  prepareCopyPages,
  renderCopyPage,
} from "./render-gift-copy";
import type { Gift } from "./use-gift-list";

export type CopyFormat = "png" | "pdf";

interface CopyFile {
  blob: Blob;
  label: string;
  name: string;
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

export async function generateGiftCopy(
  format: CopyFormat,
  pages: Gift[][],
  host: HTMLElement,
  signal: AbortSignal,
  onPage: (page: number) => void
): Promise<CopyFile[]> {
  const [pdf] = await Promise.all([
    format === "pdf" ? pdfDocument() : undefined,
    prepareCopyPages(host),
  ]);
  signal.throwIfAborted();

  const files: CopyFile[] = [];
  const count = pages.length;
  for (const [index, article] of host.querySelectorAll("article").entries()) {
    onPage(index + 1);
    const canvas = renderCopyPage(article);
    // biome-ignore lint/performance/noAwaitInLoops: Solo se mantiene un lienzo a la vez.
    const blob = await encodeCopyPage(canvas);
    canvas.width = 0;
    signal.throwIfAborted();

    if (pdf) {
      if (index > 0) {
        pdf.addPage([copyWidth, copyHeight], "portrait");
      }
      const png = new Uint8Array(await blob.arrayBuffer());
      pdf.addImage(png, "PNG", 0, 0, copyWidth, copyHeight, undefined, "FAST");

      const origin = article.getBoundingClientRect();
      for (const [position, card] of article.querySelectorAll("li").entries()) {
        const { link } = pages[index][position];
        if (isPurchaseLink(link)) {
          const { x, y, width, height } = card.getBoundingClientRect();
          pdf.link(x - origin.x, y - origin.y, width, height, {
            url: new URL(link).href,
          });
        }
      }
    } else {
      const number = index + 1;
      files.push({
        blob,
        label:
          count === 1 ? "Descargar PNG" : `Descargar PNG, página ${number}`,
        name: `regalame-pagina-${String(number).padStart(2, "0")}.png`,
      });
    }
  }

  if (pdf) {
    pdf.setProperties({ title: "Mi lista de regalos navideños" });
    return [
      {
        blob: pdf.output("blob"),
        label: "Descargar PDF",
        name: "regalame.pdf",
      },
    ];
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
    files.unshift({
      blob: new Blob([archive], { type: "application/zip" }),
      label: "Descargar todos los PNG (ZIP)",
      name: "regalame-paginas.zip",
    });
  }
  return files;
}
