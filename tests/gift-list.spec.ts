import { expect, type Page, test } from "@playwright/test";

function addGiftButton(page: Page) {
  return page.getByRole("button", { name: "Agregar manualmente" });
}

async function saveGift(page: Page, name: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre del regalo").fill(name);
  await dialog.getByRole("button", { name: "Guardar regalo" }).click();
  await expect(dialog).toBeHidden();
}

test("la lista vacía invita a agregar el primer regalo con solo el nombre", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Esta Navidad, que adivinen menos y acierten más.")
  ).toBeVisible();
  await expect(page.getByText("¿Qué te gustaría recibir?")).toBeVisible();
  await expect(addGiftButton(page)).toBeInViewport();
  await addGiftButton(page).click();
  await saveGift(page, "Bicicleta");
  await expect(page.getByRole("heading", { name: "Bicicleta" })).toBeVisible();
  await expect(
    page.getByRole("listitem").getByRole("img", { name: "Regalo navideño" })
  ).toBeVisible();
});

test("permite corregir el nombre y el enlace de compra sin perder los detalles", async ({
  page,
}) => {
  await page.goto("/");
  await addGiftButton(page).click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByLabel("Nombre del regalo");
  const link = dialog.getByLabel("Enlace de compra");
  const submit = dialog.getByRole("button", { name: "Guardar regalo" });
  await name.fill("   ");
  await dialog.getByLabel("Descripción").fill("Verde, talla M");
  await dialog.getByLabel("Tienda").fill("Bosque");
  await link.fill("ftp://ejemplo.com");
  await submit.click();
  await expect(name).toHaveAccessibleDescription(
    "Escribe el nombre del regalo."
  );
  await name.fill("  Abrigo  ");
  for (const address of [
    "javascript:alert(1)",
    "ejemplo.com",
    "https://",
    "https://dos palabras",
  ]) {
    // biome-ignore lint/performance/noAwaitInLoops: Cada corrección se hace en el mismo formulario.
    await link.fill(address);
    await submit.click();
    await expect(link).toHaveAccessibleDescription(
      "Usa una dirección válida que empiece por http:// o https://."
    );
  }
  await link.fill("https://ejemplo.com/abrigo");
  await submit.click();
  const gift = page.getByRole("listitem");
  await expect(gift.getByRole("heading")).toHaveText("Abrigo");
  await expect(gift.getByText("Verde, talla M")).toBeVisible();
  await expect(gift.getByText("Bosque")).toBeVisible();
  await expect(gift.getByRole("link")).toHaveAttribute(
    "href",
    "https://ejemplo.com/abrigo"
  );
});

test("respeta los límites de texto de la lista y del regalo", async ({
  page,
}) => {
  await page.goto("/");
  const owner = page.getByLabel("Tu nombre");
  await owner.fill("A".repeat(31));
  await expect(owner).toHaveValue("A".repeat(30));
  await addGiftButton(page).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Descripción").fill("D".repeat(101));
  await dialog.getByLabel("Tienda").fill("T".repeat(31));
  await saveGift(page, "R".repeat(61));
  const gift = page.getByRole("listitem");
  await expect(gift.getByRole("heading")).toHaveText("R".repeat(60));
  await expect(gift.getByText("D".repeat(100), { exact: true })).toBeVisible();
  await expect(gift.getByText("T".repeat(30), { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
});

test("al recargar recupera automáticamente la lista de este navegador", async ({
  page,
}) => {
  await page.goto("/");
  const owner = page.getByLabel("Tu nombre");
  await owner.fill("Luz");
  await addGiftButton(page).click();
  await page.getByLabel("Descripción").fill("Talla 38");
  await page.getByLabel("Tienda").fill("Bosque");
  await page
    .getByLabel("Enlace de compra")
    .fill("http://ejemplo.com/zapatillas");
  await saveGift(page, "Zapatillas");
  await page.reload();
  await expect(
    page.getByText("Tu lista se guarda en este navegador.")
  ).toBeVisible();
  await expect(owner).toHaveValue("Luz");
  const gift = page.getByRole("listitem");
  await expect(gift.getByRole("heading")).toHaveText("Zapatillas");
  await expect(gift.getByText("Talla 38")).toBeVisible();
  await expect(gift.getByText("Bosque")).toBeVisible();
  await expect(gift.getByRole("link")).toHaveAttribute(
    "href",
    "http://ejemplo.com/zapatillas"
  );
  await owner.fill("Luisa");
  await page.reload();
  await expect(owner).toHaveValue("Luisa");
});

async function fillGifts(page: Page, count: number) {
  for (let index = 1; index <= count; index += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: Hay que cerrar el formulario antes de abrir el siguiente.
    await addGiftButton(page).click();
    await saveGift(page, `Regalo ${index}`);
  }
}

test("si falla el guardado, avisa y permite seguir con la lista en pantalla", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await fillGifts(page, 10);
  await page.getByRole("button", { name: "Editar Regalo 10" }).click();
  await page.evaluate(() => {
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function abortWrite(...args) {
      const request = put.apply(this, args);
      IDBObjectStore.prototype.put = put;
      this.transaction.abort();
      return request;
    };
  });
  await page.getByLabel("Nombre del regalo").fill("Bicicleta");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const warning = page
    .getByRole("alert")
    .filter({ hasText: "No se pudo guardar" });
  await expect(warning).toBeInViewport();
  await expect(page.getByRole("heading", { name: "Bicicleta" })).toBeVisible();
  await addGiftButton(page).click();
  await saveGift(page, "Libro");
  await expect(warning).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Bicicleta" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Libro" })).toBeVisible();
});

test("impide agregar el regalo 31 y conserva la edición al llegar al límite", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await fillGifts(page, 30);
  await expect(
    page.getByText(
      "Llegaste al límite de 30 regalos. Puedes seguir editándolos."
    )
  ).toBeVisible();
  await expect(addGiftButton(page)).toBeDisabled();
  await addGiftButton(page).press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Editar Regalo 30" }).click();
  await expect(page.getByLabel("Nombre del regalo")).toHaveValue("Regalo 30");
  await page.getByLabel("Nombre del regalo").fill("Libro");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const gifts = page.getByRole("listitem");
  await expect(gifts.last().getByRole("heading")).toHaveText("Libro");
  await page.reload();
  await expect(gifts).toHaveCount(30);
  await expect(gifts.last().getByRole("heading")).toHaveText("Libro");
  await expect(addGiftButton(page)).toBeDisabled();
});

test("una segunda pestaña conserva los regalos y el nombre guardados desde la otra", async ({
  page,
  context,
}) => {
  const second = await context.newPage();
  await page.goto("/");
  await second.goto("/");
  await expect(addGiftButton(second)).toBeEnabled();
  await addGiftButton(page).click();
  await saveGift(page, "Bicicleta");
  await second.getByLabel("Tu nombre").fill("Luz");
  await addGiftButton(second).click();
  await saveGift(second, "Libro");
  await page.reload();
  await expect(page.getByLabel("Tu nombre")).toHaveValue("Luz");
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText([
    "Bicicleta",
    "Libro",
  ]);
});
