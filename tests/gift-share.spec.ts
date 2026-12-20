import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";
import { addGiftButton, nextStep } from "./gift-actions";

declare global {
  interface Window {
    copiedMessages: string[];
    delayNextEncode: boolean;
    delayNextWrite: boolean;
    releaseEncode?: () => void;
    releaseWrite?: () => void;
    sharedCopies: { activated: boolean; data: ShareData }[];
    shareMode: "supported" | "cancel" | "failed" | "single-file" | "files-only";
  }
}

const pngNames = ["regalitos-pagina-01.png", "regalitos-pagina-02.png"];

async function addGift(page: Page, name: string, link?: string) {
  await addGiftButton(page).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Nombre del regalo").fill(name);
  if (link) {
    await nextStep(page);
    await nextStep(page);
    await form.getByLabel("Enlace de compra").fill(link);
  }
  await form
    .getByRole("button", { name: link ? "Guardar regalo" : "Guardar ahora" })
    .click();
  await expect(form).toBeHidden();
}

async function openPreview(page: Page) {
  await page.getByRole("button", { name: "Ver mi lista de regalos" }).click();
  return page.getByRole("dialog", { name: "Vista previa" });
}

async function installShareMock(page: Page) {
  await page.addInitScript(() => {
    window.sharedCopies = [];
    window.copiedMessages = [];
    window.shareMode = "supported";
    Object.defineProperties(navigator, {
      canShare: {
        value: ({ files, text }: ShareData) => {
          if (window.shareMode === "files-only") {
            return !text;
          }
          return (
            window.shareMode !== "single-file" || !files || files.length === 1
          );
        },
      },
      clipboard: {
        value: {
          writeText: (text: string) => {
            window.copiedMessages.push(text);
            return Promise.resolve();
          },
        },
      },
      share: {
        value: (data: ShareData) => {
          window.sharedCopies.push({
            activated: navigator.userActivation.isActive,
            data,
          });
          if (window.shareMode === "cancel") {
            return Promise.reject(new DOMException("Cancelado", "AbortError"));
          }
          if (window.shareMode === "failed") {
            return Promise.reject(
              new DOMException("No disponible", "DataError")
            );
          }
          return Promise.resolve();
        },
      },
    });
  });
}

test("comparte las dos imágenes de una lista con una sola pulsación", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await installShareMock(page);
  await page.addInitScript(() => {
    // Permite actualizar el orden con la vista previa abierta.
    const onComplete = Object.getOwnPropertyDescriptor(
      IDBTransaction.prototype,
      "oncomplete"
    );
    const setComplete = onComplete?.set;
    Object.defineProperty(IDBTransaction.prototype, "oncomplete", {
      ...onComplete,
      set(this: IDBTransaction, callback: (event: Event) => void) {
        if (window.delayNextWrite && this.mode === "readwrite") {
          window.delayNextWrite = false;
          setComplete?.call(this, (event: Event) => {
            window.releaseWrite = () => callback.call(this, event);
          });
        } else {
          setComplete?.call(this, callback);
        }
      },
    });

    const { toBlob } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      if (window.delayNextEncode) {
        window.delayNextEncode = false;
        toBlob.call(
          this,
          (blob) => {
            window.releaseEncode = () => callback(blob);
          },
          type,
          quality
        );
        return;
      }
      toBlob.call(this, callback, type, quality);
    };
  });
  await page.goto("/");
  await page.getByLabel("Tu nombre").fill("María");
  await addGift(page, "Patines", "https://tienda.example/patines");
  for (const name of ["Abrigo", "Bufanda", "Gorro", "Guantes"]) {
    // biome-ignore lint/performance/noAwaitInLoops: Cada regalo se guarda antes de abrir el siguiente formulario.
    await addGift(page, name);
  }
  await addGift(page, "Botas", "https://tienda.example/botas");
  await addGift(page, "Libro", "https://tienda.example/libro");

  await page.evaluate(() => {
    window.delayNextWrite = true;
  });
  await page
    .getByRole("button", { name: "Más opciones de Libro" })
    .press("Enter");
  await page.getByRole("button", { name: "Subir Libro" }).press("Enter");
  await page.waitForFunction(() => typeof window.releaseWrite === "function");

  const preview = await openPreview(page);
  const delivery = preview.getByRole("region", {
    name: "Compartir o descargar la copia",
  });
  const share = delivery.getByRole("button", { name: "Compartir Mi lista" });
  await preview.getByRole("button", { name: "Nochebuena" }).press("Enter");
  await expect(share).toBeEnabled();
  const links = delivery.getByRole("button", { name: "Compartir enlaces" });
  await expect(links).toBeVisible();

  await page.evaluate(() => {
    window.delayNextEncode = true;
    window.releaseWrite?.();
  });
  await page.waitForFunction(() => typeof window.releaseEncode === "function");
  await expect(share).toBeDisabled();
  await expect(
    preview.getByRole("article").getByRole("heading", { level: 3 })
  ).toHaveText(["Patines", "Abrigo", "Bufanda", "Gorro", "Guantes", "Libro"]);
  await preview
    .getByRole("button", { name: "Página siguiente" })
    .press("Enter");
  await expect(preview.getByRole("heading", { name: "Botas" })).toBeVisible();
  await expect(preview.getByText("Con cariño, María")).toBeVisible();
  await page.evaluate(() => window.releaseEncode?.());

  await expect(share).toBeEnabled();
  expect(await page.evaluate(() => window.sharedCopies)).toEqual([]);
  await share.press("Enter");
  await expect(share).toBeFocused();
  const shared = await page.evaluate(() =>
    Promise.all(
      window.sharedCopies.map(async ({ activated, data }) => ({
        activated,
        files: await Promise.all(
          (data.files ?? []).map(async (file) => {
            const header = new DataView(await file.slice(16, 24).arrayBuffer());
            return {
              dimensions: [header.getUint32(0), header.getUint32(4)],
              name: file.name,
              type: file.type,
            };
          })
        ),
        text: data.text,
      }))
    )
  );
  const message = [
    "🎁 Mi lista de regalos",
    "Patines\nhttps://tienda.example/patines",
    "Libro\nhttps://tienda.example/libro",
    "Botas\nhttps://tienda.example/botas",
  ].join("\n\n");
  expect(shared).toEqual([
    {
      activated: true,
      files: pngNames.map((name) => ({
        dimensions: [1080, 1350],
        name,
        type: "image/png",
      })),
      text: message,
    },
  ]);

  await page.evaluate(() => {
    window.shareMode = "cancel";
  });
  await share.press("Enter");
  await expect(share).toBeEnabled();
  await expect(share).toBeFocused();

  await page.evaluate(() => {
    window.shareMode = "single-file";
  });
  await share.press("Enter");
  const download = delivery.getByRole("button", { name: "Descargar mi lista" });
  await expect(download).toBeFocused();
  await expect(links).toBeVisible();
  expect(await page.evaluate(() => window.sharedCopies.length)).toBe(2);
  await links.press("Enter");
  expect(await page.evaluate(() => window.sharedCopies.at(-1))).toEqual({
    activated: true,
    data: { text: message },
  });

  const [zip] = await Promise.all([
    page.waitForEvent("download"),
    download.press("Enter"),
  ]);
  expect(zip.suggestedFilename()).toBe("regalitos-paginas.zip");
  expect(Object.keys(unzipSync(await readFile(await zip.path())))).toEqual(
    pngNames
  );
  await preview.press("Escape");
  await expect(
    page.getByRole("button", { name: "Ver mi lista de regalos" })
  ).toBeFocused();
  await expect(page.getByRole("listitem")).toHaveCount(7);
});

test("ofrece descargar desde el mismo botón cuando falla el menú de compartir", async ({
  page,
}) => {
  await installShareMock(page);
  await page.goto("/");
  await addGift(page, "Bufanda");
  const preview = await openPreview(page);
  await expect(
    preview.getByRole("button", { name: "Compartir enlaces" })
  ).toHaveCount(0);
  const share = preview.getByRole("button", { name: "Compartir Mi lista" });
  await expect(share).toBeEnabled();
  await page.evaluate(() => {
    window.shareMode = "failed";
  });
  await share.click();
  expect(
    await page.evaluate(() => Object.keys(window.sharedCopies[0].data))
  ).toEqual(["files"]);
  const download = preview.getByRole("button", { name: "Descargar mi lista" });
  await expect(preview.getByRole("status")).toContainText(
    "No se pudo compartir la copia"
  );
  const [png] = await Promise.all([
    page.waitForEvent("download"),
    download.click(),
  ]);
  expect(png.suggestedFilename()).toBe("regalitos-pagina-01.png");
});

const bookMessage =
  "🎁 Mi lista de regalos\n\nLibro\nhttps://tienda.example/libro";

test("conserva el envío de imágenes y copia el mensaje cuando no se admite texto", async ({
  page,
}) => {
  await installShareMock(page);
  await page.goto("/");
  await page.evaluate(() => {
    window.shareMode = "files-only";
  });
  await addGift(page, "Libro", "https://tienda.example/libro");
  const preview = await openPreview(page);
  const share = preview.getByRole("button", { name: "Compartir Mi lista" });
  await expect(share).toBeEnabled();
  await share.click();
  expect(
    await page.evaluate(() => Object.keys(window.sharedCopies[0].data))
  ).toEqual(["files"]);
  await preview.getByRole("button", { name: "Compartir enlaces" }).click();
  await expect(preview.getByText("Enlaces copiados.")).toBeVisible();
  expect(await page.evaluate(() => window.copiedMessages)).toEqual([
    bookMessage,
  ]);
});

test("cancelar el envío de enlaces respeta el portapapeles y permite reintentar", async ({
  page,
}) => {
  await installShareMock(page);
  await page.goto("/");
  await addGift(page, "Libro", "https://tienda.example/libro");
  const preview = await openPreview(page);
  const links = preview.getByRole("button", { name: "Compartir enlaces" });
  await page.evaluate(() => {
    window.shareMode = "cancel";
  });
  await links.press("Enter");
  await expect(links).toBeEnabled();
  await expect(links).toBeFocused();
  expect(await page.evaluate(() => window.copiedMessages)).toEqual([]);
  await page.evaluate(() => {
    window.shareMode = "failed";
  });
  await links.press("Enter");
  await expect(preview.getByText("Enlaces copiados.")).toBeVisible();
  expect(await page.evaluate(() => window.copiedMessages)).toEqual([
    bookMessage,
  ]);
});

test("permite copiar a mano si no hay menú ni acceso al portapapeles", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperties(navigator, {
      clipboard: { value: undefined },
      share: { value: undefined },
    });
  });
  await page.goto("/");
  await addGift(page, "Libro", "https://tienda.example/libro");
  const preview = await openPreview(page);
  await preview.getByRole("button", { name: "Compartir enlaces" }).click();
  await expect(preview.getByLabel("Mensaje con enlaces de compra")).toHaveValue(
    bookMessage
  );
  await expect(
    preview.getByRole("button", { name: "Descargar mi lista" })
  ).toBeVisible();
});
