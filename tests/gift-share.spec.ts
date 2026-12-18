import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";

declare global {
  interface Window {
    checkedFiles: File[][];
    delayNextWrite: boolean;
    releaseWrite?: () => void;
    sharedFiles: { activated: boolean; files: File[] }[];
    shareMode: "supported" | "cancel" | "single-file";
  }
}

const shop = "https://tienda.example";
const importedLink = `${shop}/patines`;
const blockedLink = `${shop}/libro`;
const pngNames = ["regalame-pagina-01.png", "regalame-pagina-02.png"];

async function addGift(page: Page, name: string, link?: string) {
  await page.getByRole("button", { name: "Agregar manualmente" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Nombre del regalo").fill(name);
  if (link) {
    await form.getByLabel("Enlace de compra").fill(link);
  }
  await form.getByRole("button", { name: "Guardar regalo" }).click();
  await expect(form).toBeHidden();
}

async function openPreview(page: Page) {
  await page.getByRole("button", { name: "Vista previa" }).click();
  return page.getByRole("dialog", { name: "Vista previa" });
}

async function installShareMock(page: Page) {
  await page.addInitScript(() => {
    window.checkedFiles = [];
    window.sharedFiles = [];
    window.shareMode = "supported";
    Object.defineProperties(navigator, {
      canShare: {
        value: ({ files }: ShareData) => {
          window.checkedFiles.push(files ?? []);
          return window.shareMode !== "single-file" || files?.length === 1;
        },
      },
      share: {
        value: ({ files }: ShareData) => {
          window.sharedFiles.push({
            activated: navigator.userActivation.isActive,
            files: files ?? [],
          });
          return window.shareMode === "cancel"
            ? Promise.reject(new DOMException("Cancelado", "AbortError"))
            : Promise.resolve();
        },
      },
    });
  });
}

async function shareCopy(preview: Locator, format: "PNG" | "PDF") {
  const generate = preview.getByRole("button", { name: `Generar ${format}` });
  await generate.press("Enter");
  const share = preview.getByRole("button", { name: `Compartir ${format}` });
  await expect(share).toBeVisible({ timeout: 10_000 });
  await expect(generate).toBeFocused();
  const { keyboard } = preview.page();
  if (format === "PNG") {
    await keyboard.press("Tab");
  }
  await keyboard.press("Tab");
  await expect(
    preview.getByRole("button", { name: "Copiar enlaces" })
  ).toBeFocused();
  await keyboard.press("Tab");
  await expect(share).toBeFocused();
  await keyboard.press("Enter");
  await expect(share).toBeFocused();
}

test("comparte, descarga y copia enlaces de una lista de siete regalos", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await installShareMock(page);
  await page.addInitScript(() => {
    // La transacción es real, pero controlamos cuándo llega su aviso de guardado.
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
  });
  await page.route(importedLink, (route) =>
    route.fulfill({
      body: "<title>Patines</title>",
      contentType: "text/html",
      headers: { "access-control-allow-origin": "*" },
    })
  );
  await page.route(blockedLink, (route) => route.abort());
  await page.goto("/");
  await page.getByLabel("Tu nombre").fill("María");

  const entry = page.getByRole("textbox", {
    name: "Pega el enlace del regalo",
  });
  const form = page.getByRole("dialog");
  await entry.fill(importedLink);
  await entry.press("Enter");
  await expect(form.getByLabel("Nombre del regalo")).toHaveValue("Patines");
  await form.getByRole("button", { name: "Guardar regalo" }).click();

  for (const name of ["Abrigo", "Bufanda", "Gorro", "Guantes", "Botas"]) {
    // biome-ignore lint/performance/noAwaitInLoops: Cada regalo se guarda antes de abrir el siguiente formulario.
    await addGift(page, name);
  }

  await entry.fill(blockedLink);
  await entry.press("Enter");
  await expect(form.getByRole("status")).toContainText(
    "No pudimos leer esta tienda."
  );
  await expect(form.getByLabel("Enlace de compra")).toHaveValue(blockedLink);
  await form.getByLabel("Nombre del regalo").fill("Libro");
  await form.getByRole("button", { name: "Guardar regalo" }).click();
  await expect(form).toBeHidden();

  await page.reload();
  await expect(page.getByLabel("Tu nombre")).toHaveValue("María");
  await page.evaluate(() => {
    window.delayNextWrite = true;
  });
  await page.getByRole("button", { name: "Subir Libro" }).press("Enter");
  await page.waitForFunction(() => typeof window.releaseWrite === "function");
  const preview = await openPreview(page);
  await preview.getByRole("button", { name: "Nochebuena" }).press("Enter");
  await expect(
    preview.getByRole("button", { name: "Nochebuena" })
  ).toHaveAttribute("aria-pressed", "true");
  const shareStalePdf = preview.getByRole("button", { name: "Compartir PDF" });
  await preview.getByRole("button", { name: "Generar PDF" }).press("Enter");
  await expect(shareStalePdf).toBeVisible();
  await page.evaluate(() => window.releaseWrite?.());
  await expect(shareStalePdf).toBeHidden();
  await expect(
    preview.getByRole("article").getByRole("heading", { level: 3 })
  ).toHaveText(["Patines", "Abrigo", "Bufanda", "Gorro", "Guantes", "Libro"]);
  await preview
    .getByRole("button", { name: "Página siguiente" })
    .press("Enter");
  await expect(preview.getByRole("heading", { name: "Botas" })).toBeVisible();
  await expect(preview.getByText("Con cariño, María")).toBeVisible();

  await shareCopy(preview, "PNG");
  await shareCopy(preview, "PDF");
  const shared = await page.evaluate(async () => ({
    checked: window.checkedFiles.map((files) => files.map((file) => file.name)),
    shared: await Promise.all(
      window.sharedFiles.map(async ({ activated, files }) => ({
        activated,
        files: await Promise.all(
          files.map(async (file) => ({
            dimensions:
              file.type === "image/png"
                ? await file
                    .slice(16, 24)
                    .arrayBuffer()
                    .then((data) => {
                      const header = new DataView(data);
                      return [header.getUint32(0), header.getUint32(4)];
                    })
                : undefined,
            name: file.name,
            pages:
              file.type === "application/pdf"
                ? (await file.text()).match(/\/Type \/Page\b/g)?.length
                : undefined,
            type: file.type,
          }))
        ),
      }))
    ),
  }));
  expect(shared).toEqual({
    checked: [pngNames, ["regalame.pdf"]],
    shared: [
      {
        activated: true,
        files: pngNames.map((name) => ({
          dimensions: [1080, 1350],
          name,
          type: "image/png",
        })),
      },
      {
        activated: true,
        files: [{ name: "regalame.pdf", pages: 2, type: "application/pdf" }],
      },
    ],
  });

  await page.evaluate(() => {
    window.shareMode = "cancel";
  });
  const sharePdf = preview.getByRole("button", { name: "Compartir PDF" });
  await sharePdf.press("Enter");
  await expect(sharePdf).toBeEnabled();
  await expect(sharePdf).toBeFocused();
  await expect(preview.getByRole("heading", { name: "Botas" })).toBeVisible();
  const [pdf] = await Promise.all([
    page.waitForEvent("download"),
    preview.getByRole("link", { name: "Descargar PDF" }).click(),
  ]);
  expect(
    (await readFile(await pdf.path(), "latin1")).match(/\/Type \/Page\b/g)
  ).toHaveLength(2);

  await page.evaluate(() => {
    window.shareMode = "single-file";
  });
  await shareCopy(preview, "PNG");
  await expect(
    preview.getByText("Este dispositivo no puede compartir estos archivos.", {
      exact: false,
    })
  ).toBeVisible();
  expect(await page.evaluate(() => window.sharedFiles.length)).toBe(3);
  expect(
    await page.evaluate(() =>
      window.checkedFiles.at(-1)?.map(({ name }) => name)
    )
  ).toEqual(pngNames);
  const [zip] = await Promise.all([
    page.waitForEvent("download"),
    preview
      .getByRole("link", { name: "Descargar todos los PNG (ZIP)" })
      .click(),
  ]);
  expect(Object.keys(unzipSync(await readFile(await zip.path())))).toEqual(
    pngNames
  );

  await preview.getByRole("button", { name: "Copiar enlaces" }).press("Enter");
  await expect(preview.getByText("Enlaces copiados.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `Mi lista de regalos navideños\n\nPatines\n${importedLink}\n\nLibro\n${blockedLink}`
  );
  await preview.press("Escape");
  await expect(
    page.getByRole("button", { name: "Vista previa" })
  ).toBeFocused();
  await expect(page.getByRole("listitem")).toHaveCount(7);
});

test("explica si faltan enlaces y permite seleccionar el mensaje cuando falla el portapapeles", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () =>
        new Promise<void>((_, reject) => {
          window.addEventListener(
            "clipboard-denied",
            () => reject(new DOMException("Denegado", "NotAllowedError")),
            { once: true }
          );
        }),
    });
  });
  await page.goto("/");
  await addGift(page, "Bufanda");
  const preview = await openPreview(page);
  const copy = preview.getByRole("button", { name: "Copiar enlaces" });
  await copy.press("Enter");
  await expect(
    preview.getByText("Tu lista todavía no tiene enlaces de compra.")
  ).toBeVisible();
  await preview.press("Escape");

  await addGift(page, "Patines", importedLink);
  await addGift(page, "Libro", blockedLink);
  await page.getByRole("button", { name: "Subir Libro" }).press("Enter");
  await openPreview(page);
  await expect(
    preview.getByRole("article").getByRole("heading", { level: 3 })
  ).toHaveText(["Bufanda", "Libro", "Patines"]);
  await copy.press("Enter");
  const forest = preview.getByRole("button", { name: "Bosque" });
  await forest.focus();
  await page.evaluate(() =>
    window.dispatchEvent(new Event("clipboard-denied"))
  );
  const message = preview.getByRole("textbox", {
    name: "Mensaje con enlaces de compra",
  });
  await expect(message).toBeVisible();
  await expect(forest).toBeFocused();
  await forest.press("Enter");
  await expect(message).toBeVisible();

  await copy.press("Enter");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("clipboard-denied"))
  );
  await expect(message).toBeFocused();
  await expect(message).toHaveValue(
    `Mi lista de regalos navideños\n\nLibro\n${blockedLink}\n\nPatines\n${importedLink}`
  );
  expect(
    await message.evaluate((input: HTMLTextAreaElement) =>
      input.value.slice(input.selectionStart, input.selectionEnd)
    )
  ).toContain(blockedLink);
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Vista previa" })
  ).toBeFocused();
});
