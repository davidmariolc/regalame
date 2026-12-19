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
