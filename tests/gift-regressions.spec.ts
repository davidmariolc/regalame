import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { addGiftButton, nextStep } from "./gift-actions";

const imageData = /^data:image/;

test.use({ reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(addGiftButton(page)).toBeEnabled();
});

function button(page: Page, name: string) {
  return page.getByRole("button", { exact: true, name });
}

async function add(page: Page, name: string) {
  await addGiftButton(page).click();
  await page.getByLabel("Nombre del regalo").fill(name);
  await button(page, "Guardar ahora").click();
  await expect(page.getByRole("dialog")).toBeHidden();
}

async function secondTab(page: Page) {
  const tab = await page.context().newPage();
  await tab.goto("/");
  await expect(addGiftButton(tab)).toBeEnabled();
  return tab;
}

async function remove(page: Page, name: string) {
  await button(page, `Más opciones de ${name}`).click();
  await button(page, `Eliminar ${name}`).click();
  await expect(button(page, `Editar ${name}`)).toHaveCount(0);
}

test("combina cambios en campos distintos entre pestañas", async ({ page }) => {
  await add(page, "Bicicleta");
  const other = await secondTab(page);
  await button(page, "Editar Bicicleta").click();
  await page.getByLabel("Nombre del regalo").fill("Bici");
  await button(other, "Editar Bicicleta").click();
  await nextStep(other);
  await other.getByLabel("Descripción").fill("Verde");
  await button(other, "Guardar cambios").click();
  await expect(other.getByText("Verde")).toBeVisible();
  await button(page, "Guardar cambios").click();
  await expect(button(page, "Editar Bici")).toBeVisible();
  await page.reload();
  await expect(button(page, "Editar Bici")).toBeVisible();
  await expect(page.getByRole("listitem")).toContainText("Verde");
});

test("avisa antes de guardar dos cambios distintos del mismo campo", async ({
  page,
}) => {
  await add(page, "Bicicleta");
  const other = await secondTab(page);
  await button(page, "Editar Bicicleta").click();
  await page.getByLabel("Nombre del regalo").fill("Bici roja");
  await button(other, "Editar Bicicleta").click();
  await other.getByLabel("Nombre del regalo").fill("Bici azul");
  await button(other, "Guardar cambios").click();
  await expect(button(other, "Editar Bici azul")).toBeVisible();
  await button(page, "Guardar cambios").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "mismo dato"
  );
  await expect(page.getByLabel("Nombre del regalo")).toHaveValue("Bici roja");
  await button(page, "Guardar como nuevo").click();
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText([
    "Bici azul",
    "Bici roja",
  ]);
});

async function download(page: Page) {
  const file = page.waitForEvent("download");
  await button(page, "Descargar mi lista").click();
  return readFile(await (await file).path());
}

test("actualiza la firma aun con la vista previa abierta", async ({ page }) => {
  await page.getByLabel("Tu nombre").fill("Lucía");
  await add(page, "Libro");
  const other = await secondTab(page);
  await button(page, "Ver mi lista de regalos").click();
  const preview = page.getByRole("dialog");
  await expect(preview.getByText("Con cariño, Lucía")).toBeVisible();
  const signed = await download(page);
  await other.getByLabel("Tu nombre").fill("");
  await expect(preview.getByText("Con cariño, Lucía")).toHaveCount(0);
  expect((await download(page)).equals(signed)).toBe(false);
});

test("la copia omite una firma eliminada desde otra pestaña", async ({
  page,
}) => {
  await page.getByLabel("Tu nombre").fill("Lucía");
  await add(page, "Libro");
  const other = await secondTab(page);
  await button(other, "Opciones de la lista").click();
  await other.getByRole("menuitem").click();
  await button(other, "Limpiar mi lista").click();
  await expect(other.getByLabel("Tu nombre")).toBeEmpty();
  await add(page, "Cámara");
  await button(page, "Ver mi lista de regalos").click();
  const preview = page.getByRole("dialog");
  await expect(preview.getByText("Cámara")).toBeVisible();
  expect(await preview.innerText()).not.toContain("Lucía");
  const beforeReload = await download(page);
  await page.reload();
  await expect(page.getByLabel("Tu nombre")).toBeEmpty();
  await button(page, "Ver mi lista de regalos").click();
  expect((await download(page)).equals(beforeReload)).toBe(true);
});

test("permite rescatar como nuevo un regalo eliminado mientras se editaba", async ({
  page,
}) => {
  await add(page, "Libro");
  const other = await secondTab(page);
  await button(page, "Editar Libro").click();
  await page.getByLabel("Nombre del regalo").fill("Novela");
  await remove(other, "Libro");
  await button(page, "Guardar cambios").click();
  const form = page.getByRole("dialog");
  await expect(form.getByRole("alert")).toContainText("elimin");
  await expect(form.getByLabel("Nombre del regalo")).toHaveValue("Novela");
  await button(page, "Guardar como nuevo").click();
  await expect(button(page, "Editar Novela")).toBeVisible();
});

test("conserva el borrador si otra pestaña ocupa el último lugar", async ({
  page,
}) => {
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("regalame");
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction("lists", "readwrite");
        tx.objectStore("lists").put(
          Array.from({ length: 29 }, (_, i) => ({
            description: "",
            id: String(i),
            link: "",
            name: `Regalo ${i}`,
            store: "",
          })),
          "gifts"
        );
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onabort = () => reject(tx.error);
      };
    });
  });
  await page.reload();
  await expect(page.getByRole("listitem")).toHaveCount(29);
  const other = await secondTab(page);
  await addGiftButton(page).click();
  await page.getByLabel("Nombre del regalo").fill("Cámara");
  await nextStep(page);
  await page.getByLabel("Descripción").fill("Compacta");
  await add(other, "Último");
  await button(page, "Guardar ahora").click();
  const form = page.getByRole("dialog");
  await expect(form.getByRole("alert")).toContainText("30");
  await expect(form.getByLabel("Descripción")).toHaveValue("Compacta");
  await remove(other, "Último");
  await button(page, "Guardar ahora").click();
  await expect(button(page, "Editar Cámara")).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(30);
});

test("corregir el enlace mantiene nombre, tienda y foto importados", async ({
  page,
}) => {
  const url = "https://tienda.example/reno";
  await page.route(`${url}?ref=promo`, (route) =>
    route.fulfill({
      body: '<title>Reno</title><meta property="og:site_name" content="Polo"><meta property="og:image" content="/foto.webp">',
      contentType: "text/html",
      headers: { "access-control-allow-origin": "*" },
    })
  );
  await page.route("https://tienda.example/foto.webp", (route) =>
    route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      path: "public/plantillas/bosque.webp",
    })
  );
  await button(page, "Pegar un enlace").click();
  await page.getByLabel("Pega el enlace del regalo").fill(`${url}?ref=promo`);
  await button(page, "Leer enlace").click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("img", { name: "Foto del regalo" })
  ).toBeVisible();
  await button(page, "Revisar enlace").click();
  await dialog.getByLabel("Enlace de compra").fill(url);
  expect(await dialog.getByLabel("Tienda").inputValue()).toBe("Polo");
  await button(page, "Guardar regalo").click();
  await expect(button(page, "Editar Reno")).toBeVisible();
  await expect(page.getByRole("listitem").getByRole("link")).toHaveAttribute(
    "href",
    url
  );
  await expect(page.getByRole("listitem").locator("img")).toHaveAttribute(
    "src",
    imageData
  );
});

test("quitar la foto devuelve el foco al selector", async ({ page }) => {
  await addGiftButton(page).click();
  await page.getByLabel("Nombre del regalo").fill("Reloj");
  await nextStep(page);
  await page
    .getByLabel("Subir foto")
    .setInputFiles("public/plantillas/bosque.webp");
  await button(page, "Quitar foto").press("Enter");
  await expect(page.getByLabel("Subir foto")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Continuar")).toBeFocused();
});

async function copy(page: Page, description: string) {
  await button(page, "Editar Mesa").click();
  await nextStep(page);
  await page.getByLabel("Descripción").fill(description);
  await button(page, "Guardar cambios").click();
  await button(page, "Ver mi lista de regalos").click();
  const preview = page.getByRole("dialog").getByRole("listitem").locator("p");
  expect(await preview.innerText()).toBe(description);
  const bytes = await download(page);
  await button(page, "Volver al editor").click();
  return bytes;
}

test("el PNG distingue los saltos de línea de los espacios", async ({
  page,
}) => {
  await add(page, "Mesa");
  const multiline = await copy(page, "Talla M\nNegro");
  const single = await copy(page, "Talla M Negro");
  expect(multiline.equals(single)).toBe(false);
});

async function abortNextWrite(page: Page) {
  await page.evaluate(() => {
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function abortWrite(...args) {
      const request = put.apply(this, args);
      IDBObjectStore.prototype.put = put;
      this.transaction.abort();
      return request;
    };
  });
}

test("conserva una edición pendiente en conflicto al guardar otro regalo", async ({
  page,
}) => {
  await add(page, "Libro");
  const other = await secondTab(page);
  await button(page, "Editar Libro").click();
  await page.getByLabel("Nombre del regalo").fill("Mi edición local");
  await abortNextWrite(page);
  await button(page, "Guardar cambios").click();
  await expect(
    page.getByText("No se pudo guardar", { exact: false })
  ).toBeVisible();
  await button(other, "Editar Libro").click();
  await other.getByLabel("Nombre del regalo").fill("Edición de B");
  await button(other, "Guardar cambios").click();
  await expect(button(other, "Editar Edición de B")).toBeVisible();
  await add(page, "Segundo regalo");
  await expect(
    page.getByText("Mi edición local", { exact: false })
  ).toBeVisible();
  await expect(button(page, "Editar Edición de B")).toBeVisible();
  await button(page, "Guardar como nuevo").click();
  await expect(button(page, "Editar Mi edición local")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText([
    "Edición de B",
    "Segundo regalo",
    "Mi edición local",
  ]);
});

test("limpiar desde otra pestaña invalida la firma pendiente", async ({
  page,
}) => {
  await add(page, "Libro");
  const other = await secondTab(page);
  await abortNextWrite(page);
  await page.getByLabel("Tu nombre").fill("Nombre local");
  await expect(
    page.getByText("No se pudo guardar", { exact: false })
  ).toBeVisible();
  await button(other, "Opciones de la lista").click();
  await other.getByRole("menuitem").click();
  await button(other, "Limpiar mi lista").click();
  await expect(button(other, "Anotar mi primer regalo")).toBeVisible();
  await expect(page.getByLabel("Tu nombre")).toBeEmpty();
  await other.getByLabel("Tu nombre").fill("Nombre B");
  await add(page, "Nueva lista");
  await button(page, "Ver mi lista de regalos").click();
  await expect(page.getByRole("dialog")).toContainText("Con cariño, Nombre B");
});

test("respeta el foco elegido al entrar al paso de compra", async ({
  page,
}) => {
  await addGiftButton(page).click();
  await page.getByLabel("Nombre del regalo").fill("Abrigo");
  await nextStep(page);
  await page.evaluate(() => {
    const observer = new MutationObserver(() => {
      const link = document.querySelector<HTMLInputElement>("input[name=link]");
      if (link) {
        observer.disconnect();
        link.focus();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await nextStep(page);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
  await page.keyboard.insertText("https://ejemplo.com/abrigo");
  await expect(page.getByLabel("Enlace de compra")).toHaveValue(
    "https://ejemplo.com/abrigo"
  );
  await expect(page.getByLabel("Tienda")).toBeEmpty();
});

test("permite desplazar la vista ampliada con teclado", async ({ page }) => {
  await add(page, "Libro");
  await button(page, "Ver mi lista de regalos").click();
  await button(page, "Ampliar vista previa").press("Enter");
  await page.keyboard.press("Shift+Tab");
  const viewport = page.getByRole("region", { name: "Página desplazable" });
  await expect(viewport).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("PageDown");
  await expect
    .poll(() => viewport.evaluate((el) => el.scrollLeft + el.scrollTop))
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(button(page, "Ampliar vista previa")).toBeFocused();
});

test("mantiene una descripción de treinta líneas dentro de la tarjeta", async ({
  page,
}) => {
  await page.getByLabel("Tu nombre").fill("M".repeat(30));
  await addGiftButton(page).click();
  await page.getByLabel("Nombre del regalo").fill("W".repeat(60));
  await nextStep(page);
  await page.getByLabel("Descripción").fill(`1${"\n".repeat(98)}2`);
  await nextStep(page);
  await page.getByLabel("Tienda").fill("X".repeat(30));
  await button(page, "Guardar regalo").click();
  for (const name of ["Dos", "Tres", "Cuatro", "Cinco"]) {
    // biome-ignore lint/performance/noAwaitInLoops: El formulario se abre una vez por regalo.
    await add(page, name);
  }
  await addGiftButton(page).click();
  await page.getByLabel("Nombre del regalo").fill("Colores");
  await nextStep(page);
  const text = Array.from({ length: 30 }, (_, i) => String(i + 1)).join("\n");
  await page.getByLabel("Descripción").fill(text);
  await button(page, "Guardar ahora").click();
  await button(page, "Ver mi lista de regalos").click();
  await download(page);
  const cards = page.getByRole("dialog").getByRole("listitem");
  await expect(cards.last().locator("p")).toHaveText(text);
  const overflow = await cards.evaluateAll((items) =>
    items.flatMap((card) => {
      const bounds = card.getBoundingClientRect();
      return Array.from(card.querySelectorAll("p"), (paragraph) => {
        const range = document.createRange();
        range.selectNodeContents(paragraph);
        const letters = range.getBoundingClientRect();
        return Math.max(
          letters.bottom - bounds.bottom,
          letters.right - bounds.right
        );
      });
    })
  );
  expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
});

test("al reintentar la copia recupera también las imágenes visibles", async ({
  page,
}) => {
  await add(page, "Libro");
  await page.context().setOffline(true);
  await button(page, "Ver mi lista de regalos").click();
  const preview = page.getByRole("dialog");
  await expect(preview.getByRole("alert")).toContainText("No se pudo preparar");
  await page.context().setOffline(false);
  await button(page, "Compartir Mi lista").click();
  await download(page);
  await expect
    .poll(() =>
      preview
        .locator("img")
        .evaluateAll(
          (images) =>
            images.filter(
              (i) => i instanceof HTMLImageElement && !i.naturalWidth
            ).length
        )
    )
    .toBe(0);
});

test("rechaza un nombre compuesto solo por caracteres invisibles", async ({
  page,
}) => {
  await addGiftButton(page).click();
  const name = page.getByLabel("Nombre del regalo");
  await name.fill("\u200b");
  await button(page, "Guardar ahora").click();
  await expect(name).toHaveAccessibleDescription(
    "Escribe el nombre del regalo."
  );
  await name.fill("👩‍💻");
  await button(page, "Guardar ahora").click();
  await expect(button(page, "Editar 👩‍💻")).toBeVisible();
});
