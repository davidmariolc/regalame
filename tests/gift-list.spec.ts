import { expect, type Page, test } from "@playwright/test";
import { addGiftButton, nextStep, previousStep } from "./gift-actions";

async function saveGift(page: Page, name: string) {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre del regalo").fill(name);
  await dialog.getByRole("button", { name: "Guardar ahora" }).click();
  await expect(dialog).toBeHidden();
}

test("la lista vacía invita a agregar el primer regalo con solo el nombre", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Esta Navidad me encantaría recibir…")
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Anotar mi primer regalo" })
  ).toBeVisible();
  await expect(addGiftButton(page)).toBeInViewport();
  await addGiftButton(page).click();
  await saveGift(page, "Bicicleta");
  await expect(page.getByRole("heading", { name: "Bicicleta" })).toBeVisible();
  await expect(
    page.getByRole("listitem").getByRole("img", { name: "Regalo navideño" })
  ).toBeVisible();
});

test("la guía mueve el foco entre pasos y conserva los detalles al volver con el teclado", async ({
  page,
}) => {
  await page.goto("/");
  await addGiftButton(page).click();
  const dialog = page.getByRole("dialog", { name: "Agregar regalo" });
  const name = dialog.getByLabel("Nombre del regalo");
  const description = dialog.getByLabel("Descripción");
  await expect(dialog.getByText("Paso 1 de 3")).toBeVisible();
  await expect(name).toBeFocused();
  await name.fill("Bicicleta");
  await name.press("Enter");
  await expect(dialog.getByText("Paso 2 de 3")).toBeVisible();
  await expect(description).toBeFocused();
  await description.fill("Con cesta");
  await dialog.getByRole("button", { name: "Continuar" }).press("Enter");
  await expect(dialog.getByText("Paso 3 de 3")).toBeVisible();
  const store = dialog.getByLabel("Tienda");
  await expect(store).toBeFocused();
  await store.fill("Bici Sur");
  await dialog.getByRole("button", { name: "Volver" }).press("Enter");
  await expect(description).toBeFocused();
  await expect(description).toHaveValue("Con cesta");
  await dialog.getByRole("button", { name: "Guardar ahora" }).press("Enter");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("listitem")).toContainText("Bici Sur");
  await expect(addGiftButton(page)).toBeFocused();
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
  await nextStep(page);
  await expect(name).toHaveAccessibleDescription(
    "Escribe el nombre del regalo."
  );
  await expect(name).toBeFocused();
  await name.fill("  Abrigo  ");
  await nextStep(page);
  await dialog.getByLabel("Descripción").fill("Verde, talla M");
  await nextStep(page);
  await dialog.getByLabel("Tienda").fill("Bosque");
  await link.fill("ftp://ejemplo.com");
  await previousStep(page);
  await dialog.getByRole("button", { name: "Guardar ahora" }).click();
  await expect(link).toBeFocused();
  await expect(link).toHaveAccessibleDescription(
    "Usa una dirección válida que empiece por http:// o https://."
  );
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
  await expect(gift.getByRole("link", { name: "Bosque" })).toBeVisible();
  await expect(gift.getByRole("link")).toHaveAttribute(
    "href",
    "https://ejemplo.com/abrigo"
  );
});

test("edita un regalo con sus datos actuales y permite cancelar sin guardarlos", async ({
  page,
}) => {
  await page.goto("/");
  await addGiftButton(page).click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByLabel("Nombre del regalo");
  const description = dialog.getByLabel("Descripción");
  const store = dialog.getByLabel("Tienda");
  const link = dialog.getByLabel("Enlace de compra");
  await name.fill("Abrigo");
  await nextStep(page);
  await description.fill("Verde, talla M");
  await nextStep(page);
  await store.fill("Bosque");
  await link.fill("https://ejemplo.com/abrigo");
  await dialog.getByRole("button", { name: "Guardar regalo" }).click();

  const edit = page.getByRole("button", { name: "Editar Abrigo" });
  await edit.click();
  await expect(name).toHaveValue("Abrigo");
  await nextStep(page);
  await expect(description).toHaveValue("Verde, talla M");
  await nextStep(page);
  await expect(store).toHaveValue("Bosque");
  await expect(link).toHaveValue("https://ejemplo.com/abrigo");
  await previousStep(page);
  await previousStep(page);
  await name.fill("Regalo descartado");
  await dialog.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialog).toBeHidden();
  await expect(edit).toBeFocused();

  await edit.click();
  await expect(name).toHaveValue("Abrigo");
  await nextStep(page);
  await description.fill("Verde, talla L");
  await dialog.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(dialog).toBeHidden();
  const gifts = page.getByRole("listitem");
  await expect(gifts).toHaveCount(1);
  await expect(gifts.getByText("Verde, talla L")).toBeVisible();
});

test.describe("gestiona el orden de la lista", () => {
  test.use({ hasTouch: true });

  test("edita, reordena con teclado y toque, elimina y recupera el regalo al recargar", async ({
    page,
  }) => {
    await page.goto("/");
    await addGiftButton(page).click();
    await page.getByLabel("Nombre del regalo").fill("Abrigo");
    await nextStep(page);
    await page.getByLabel("Descripción").fill("Verde");
    await page.getByRole("button", { name: "Guardar ahora" }).click();
    await addGiftButton(page).click();
    await page.getByLabel("Nombre del regalo").fill("Abrigo");
    await nextStep(page);
    await page.getByLabel("Descripción").fill("Azul");
    await page.getByRole("button", { name: "Guardar ahora" }).click();
    await addGiftButton(page).click();
    await page.getByLabel("Nombre del regalo").fill("Novela");
    await nextStep(page);
    await nextStep(page);
    await page.getByLabel("Tienda").fill("Librería");
    await page.getByLabel("Enlace de compra").fill("https://ejemplo.com/libro");
    await page.getByRole("button", { name: "Guardar regalo" }).click();
    await page.getByRole("button", { name: "Editar Novela" }).click();
    await page.getByLabel("Nombre del regalo").fill("Libro");
    await nextStep(page);
    await page.getByLabel("Descripción").fill("Edición ilustrada");
    await page.getByRole("button", { name: "Guardar cambios" }).click();

    const gifts = page.getByRole("listitem");
    const blue = gifts.filter({ hasText: "Azul" });
    const up = blue.getByRole("button", { name: "Subir Abrigo" });
    const options = blue.getByRole("button", {
      name: "Más opciones de Abrigo",
    });
    await expect(options).toHaveAttribute("aria-expanded", "false");
    await expect(up).toBeHidden();
    await options.press("Enter");
    await expect(options).toHaveAttribute("aria-expanded", "true");
    await expect(blue.getByText("02", { exact: true })).toBeVisible();
    await up.press("Enter");
    await expect(
      gifts.first().getByText("Azul", { exact: true })
    ).toBeVisible();
    await expect(up).toBeDisabled();
    await expect(up).toBeFocused();

    await expect(blue.getByText("01", { exact: true })).toBeVisible();
    await options.tap();
    await expect(up).toBeHidden();

    const green = gifts.filter({ hasText: "Verde" });
    await green.getByRole("button", { name: "Más opciones de Abrigo" }).tap();
    await green.getByRole("button", { name: "Bajar Abrigo" }).tap();
    await expect(gifts.nth(1).getByRole("heading")).toHaveText("Libro");
    const remove = gifts.getByRole("button", { name: "Eliminar Libro" });
    await page
      .getByRole("button", { name: "Más opciones de Libro" })
      .press("Enter");
    await remove.press("Enter");
    await expect(gifts.getByRole("heading")).toHaveText(["Abrigo", "Abrigo"]);
    const undo = page.getByRole("button", { name: "Deshacer" });
    await expect(undo).toBeFocused();
    await undo.press("Enter");
    await expect(remove).toBeFocused();
    await expect(gifts.nth(1).getByRole("heading")).toHaveText("Libro");
    await page.reload();
    await expect(gifts.getByRole("heading")).toHaveText([
      "Abrigo",
      "Libro",
      "Abrigo",
    ]);
    await expect(
      gifts.first().getByText("Azul", { exact: true })
    ).toBeVisible();
    await expect(
      gifts.last().getByText("Verde", { exact: true })
    ).toBeVisible();
    const restored = gifts.nth(1);
    await expect(restored.getByText("Edición ilustrada")).toBeVisible();
    await expect(restored.getByText("Librería")).toBeVisible();
    await expect(restored.getByRole("link")).toHaveAttribute(
      "href",
      "https://ejemplo.com/libro"
    );
    await expect(
      restored.getByRole("img", { name: "Regalo navideño" })
    ).toBeVisible();
  });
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
  await dialog.getByLabel("Nombre del regalo").fill("R".repeat(61));
  await nextStep(page);
  await dialog.getByLabel("Descripción").fill("D".repeat(101));
  await nextStep(page);
  await dialog.getByLabel("Tienda").fill("T".repeat(31));
  await dialog.getByRole("button", { name: "Guardar regalo" }).click();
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
  await page.getByLabel("Nombre del regalo").fill("Zapatillas");
  await nextStep(page);
  await page.getByLabel("Descripción").fill("Talla 38");
  await nextStep(page);
  await page.getByLabel("Tienda").fill("Bosque");
  await page
    .getByLabel("Enlace de compra")
    .fill("http://ejemplo.com/zapatillas");
  await page.getByRole("button", { name: "Guardar regalo" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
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

test("el último regalo se puede recuperar o eliminar antes de agregar otro", async ({
  page,
}) => {
  await page.goto("/");
  await addGiftButton(page).click();
  await saveGift(page, "Libro");
  const remove = page.getByRole("button", { name: "Eliminar Libro" });
  const undo = page.getByRole("button", { name: "Deshacer" });
  await page.getByRole("button", { name: "Más opciones de Libro" }).click();
  await remove.click();
  await expect(
    page.getByRole("button", { name: "Anotar mi primer regalo" })
  ).toBeVisible();
  await undo.click();
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText(
    "Libro"
  );
  await remove.click();
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await page.reload();
  await expect(addGiftButton(page)).toBeEnabled();
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await addGiftButton(page).click();
  await saveGift(page, "Patines");
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText(
    "Patines"
  );
});

test("limpiar mi lista pide confirmación y permite empezar de nuevo", async ({
  page,
}) => {
  await page.goto("/");
  const owner = page.getByLabel("Tu nombre");
  await owner.fill("Luz");
  await addGiftButton(page).click();
  await saveGift(page, "Bicicleta");
  await addGiftButton(page).click();
  await saveGift(page, "Libro");
  await page.getByRole("button", { name: "Más opciones de Libro" }).click();
  await page.getByRole("button", { name: "Eliminar Libro" }).click();
  const undo = page.getByRole("button", { name: "Deshacer" });
  await expect(undo).toBeVisible();

  const options = page.getByRole("button", { name: "Opciones de la lista" });
  const clearOption = page.getByRole("menuitem", { name: "Limpiar mi lista" });
  const dialog = page.getByRole("dialog", { name: "¿Limpiar mi lista?" });
  const cancel = dialog.getByRole("button", { name: "Cancelar" });
  await options.press("Enter");
  await expect(clearOption).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cancel).toBeFocused();
  await cancel.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(options).toBeFocused();
  await expect(owner).toHaveValue("Luz");
  await expect(page.getByRole("heading", { name: "Bicicleta" })).toBeVisible();
  await expect(undo).toBeVisible();

  await options.click();
  await clearOption.click();
  await dialog.getByRole("button", { name: "Limpiar mi lista" }).click();
  await expect(dialog).toBeHidden();
  await expect(addGiftButton(page)).toBeFocused();
  await expect(undo).toBeHidden();
  await page.reload();
  await expect(addGiftButton(page)).toBeEnabled();
  await expect(owner).toHaveValue("");
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Anotar mi primer regalo" })
  ).toBeVisible();
  await addGiftButton(page).click();
  await saveGift(page, "Patines");
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText(
    "Patines"
  );
});

async function fillGifts(page: Page, count: number) {
  for (let index = 1; index <= count; index += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: Hay que cerrar el formulario antes de abrir el siguiente.
    await addGiftButton(page).click();
    await saveGift(page, `Regalo ${index}`);
  }
}

test("limpiar la lista invalida el deshacer pendiente de otra pestaña", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await addGiftButton(page).click();
  await saveGift(page, "Bicicleta");
  await addGiftButton(page).click();
  await saveGift(page, "Libro");
  const second = await context.newPage();
  await second.goto("/");
  await page.getByRole("button", { name: "Más opciones de Libro" }).click();
  await page.getByRole("button", { name: "Eliminar Libro" }).click();
  const undo = page.getByRole("button", { name: "Deshacer" });
  await expect(undo).toBeVisible();

  await second.getByRole("button", { name: "Opciones de la lista" }).click();
  await second.getByRole("menuitem", { name: "Limpiar mi lista" }).click();
  const dialog = second.getByRole("dialog", { name: "¿Limpiar mi lista?" });
  await dialog.getByRole("button", { name: "Limpiar mi lista" }).click();
  await expect(dialog).toBeHidden();
  await addGiftButton(second).click();
  await saveGift(second, "Patines");

  await undo.click();
  await expect(undo).toBeHidden();
  await page.reload();
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText([
    "Patines",
  ]);
});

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

test("al llegar al límite permite editar y agregar otro regalo si se libera un lugar", async ({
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
  await page.getByRole("button", { name: "Más opciones de Libro" }).click();
  await gifts.last().getByRole("button", { name: "Eliminar Libro" }).click();
  await expect(gifts).toHaveCount(29);
  await expect(addGiftButton(page)).toBeEnabled();
  await page.getByRole("button", { name: "Deshacer" }).click();
  await expect(gifts).toHaveCount(30);
  await expect(gifts.last().getByRole("heading")).toHaveText("Libro");
  await gifts.last().getByRole("button", { name: "Eliminar Libro" }).click();
  await addGiftButton(page).click();
  await saveGift(page, "Patines");
  await expect(gifts).toHaveCount(30);
  await expect(gifts.last().getByRole("heading")).toHaveText("Patines");
  await expect(addGiftButton(page)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Deshacer" })).toBeDisabled();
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
