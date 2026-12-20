import { expect, type Locator, test } from "@playwright/test";
import { addGiftButton, nextStep, previousStep } from "./gift-actions";

const shop = "https://tienda.example";
const photo = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600">
  <rect width="1200" height="600" fill="red"/>
</svg>`;
const cors = { "access-control-allow-origin": "*" };
const blockedCors = { "access-control-allow-origin": "https://otro.example" };
const entryName = "Pega el enlace del regalo";

async function pasteLink(input: Locator, link: string) {
  await input.evaluate((element, value) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", value);
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData,
      })
    );
  }, link);
}

test("pega un enlace en la portada, revisa los datos y recupera la foto para Canvas", async ({
  page,
}) => {
  await page.addInitScript(() => Reflect.deleteProperty(URL, "parse"));
  const photoResponse = Promise.withResolvers<void>();
  await page.route(`${shop}/patines`, async (route) => {
    await route.fulfill({
      body: `<meta property="og:title" content="Patines &lt;Rojos&gt;">
        <meta property="og:site_name" content="Tienda de invierno">
        <meta property="og:image" content="/foto.svg">`,
      contentType: "text/html",
      headers: cors,
    });
  });
  await page.route(`${shop}/foto.svg`, async (route) => {
    await photoResponse.promise;
    await route.fulfill({
      body: photo,
      contentType: "image/svg+xml",
      headers: cors,
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Pegar un enlace" }).click();
  const entry = page.getByRole("textbox", { name: entryName });
  await expect(entry).toBeInViewport();
  await expect(entry).toBeFocused();
  await pasteLink(entry, `${shop}/patines`);
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Nombre del regalo")).toHaveValue(
    "Patines <Rojos>"
  );
  await dialog.getByRole("button", { name: "Revisar enlace" }).click();
  await expect(dialog.getByLabel("Tienda")).toHaveValue("Tienda de invierno");
  await expect(dialog.getByRole("status")).toContainText("Preparando la foto");
  const save = dialog.getByRole("button", { name: "Guardar regalo" });
  await expect(save).toBeDisabled();
  photoResponse.resolve();
  await expect(
    dialog.getByRole("img", { name: "Foto del regalo" })
  ).toBeVisible();
  await previousStep(page);
  await previousStep(page);
  await dialog.getByLabel("Nombre del regalo").fill("Patines rojos");
  await dialog.getByRole("button", { name: "Guardar ahora" }).click();
  await expect(dialog).toBeHidden();

  await page.unrouteAll();
  await page.route(`${shop}/**`, (route) => route.abort());
  await page.reload();
  const gift = page.getByRole("listitem");
  await expect(gift.getByRole("heading")).toHaveText("Patines rojos");
  await expect(gift.getByText("Tienda de invierno")).toBeVisible();
  await expect(gift.getByRole("link")).toHaveAttribute(
    "href",
    `${shop}/patines`
  );
  const exported = await gift
    .getByRole("img", { name: "Foto del regalo" })
    .evaluate(async (element: HTMLImageElement) => {
      await element.decode();
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      context?.drawImage(element, 0, 0, 1, 1);
      return {
        color: Array.from(context?.getImageData(0, 0, 1, 1).data ?? []),
        exportable: canvas.toDataURL().startsWith("data:image/png"),
        ratio: element.naturalWidth / element.naturalHeight,
      };
    });
  expect(exported).toEqual({
    color: [expect.any(Number), 0, 0, 255],
    exportable: true,
    ratio: 2,
  });
  expect(exported.color[0]).toBeGreaterThan(240);
});

test("sube, reemplaza desde el portapapeles y quita una foto guardada", async ({
  page,
}) => {
  await page.goto("/");
  await addGiftButton(page).click();
  const dialog = page.getByRole("dialog");
  const name = dialog.getByLabel("Nombre del regalo");
  await name.fill("Cuaderno");
  await nextStep(page);
  await dialog.getByLabel("Subir foto").setInputFiles({
    buffer: Buffer.from(photo),
    mimeType: "image/svg+xml",
    name: "cuaderno.svg",
  });
  const preview = dialog.getByRole("img", { name: "Foto del regalo" });
  await expect(preview).toBeVisible();
  await dialog.getByRole("button", { name: "Guardar ahora" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();

  const gift = page.getByRole("listitem");
  const savedPhoto = gift.getByRole("img", { name: "Foto del regalo" });
  const original = await savedPhoto.getAttribute("src");
  await page.getByRole("button", { name: "Editar Cuaderno" }).click();
  await expect(preview).toHaveAttribute("src", original ?? "");
  await name.evaluate(
    (input, svg) => {
      const clipboardData = new DataTransfer();
      clipboardData.items.add(
        new File([svg], "foto.svg", { type: "image/svg+xml" })
      );
      input.dispatchEvent(
        new ClipboardEvent("paste", {
          bubbles: true,
          cancelable: true,
          clipboardData,
        })
      );
    },
    photo.replace("red", "blue")
  );
  await expect(preview).not.toHaveAttribute("src", original ?? "");
  const replacement = await preview.getAttribute("src");
  await dialog.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(savedPhoto).toHaveAttribute("src", replacement ?? "");

  await page.getByRole("button", { name: "Editar Cuaderno" }).click();
  await nextStep(page);
  await dialog.getByRole("button", { name: "Quitar foto" }).click();
  await dialog.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(
    gift.getByRole("img", { name: "Regalo navideño" })
  ).toBeVisible();
});

test("permite acortar un nombre importado y completar los datos que faltan", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(URL, "canParse");
    Reflect.deleteProperty(AbortSignal, "any");
    Reflect.deleteProperty(AbortSignal, "timeout");
  });
  const title =
    "Abrigo impermeable para la lluvia y las caminatas por la montaña";
  await page.route(`${shop}/abrigo`, (route) =>
    route.fulfill({
      body: `<title>${title}</title>`,
      contentType: "text/html",
      headers: cors,
    })
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Pegar un enlace" }).click();
  await pasteLink(
    page.getByRole("textbox", { name: entryName }),
    `${shop}/abrigo`
  );
  const dialog = page.getByRole("dialog");
  const name = dialog.getByLabel("Nombre del regalo");
  await expect(name).toHaveValue(title);
  await expect(name).toHaveAccessibleDescription(
    "Acorta el nombre a 60 caracteres."
  );
  await dialog.getByRole("button", { name: "Guardar ahora" }).click();
  await expect(name).toBeFocused();
  await name.fill("Abrigo impermeable");
  await nextStep(page);
  await nextStep(page);
  await expect(dialog.getByLabel("Tienda")).toBeEmpty();
  await dialog.getByLabel("Tienda").fill("Al aire libre");
  await dialog.getByRole("button", { name: "Guardar regalo" }).click();
  await expect(
    page.getByRole("listitem").getByText("Al aire libre")
  ).toBeVisible();
});

test("el registro manual y la edición guardan enlaces sin consultar servicios", async ({
  page,
}) => {
  await page.goto("/");
  const requests: string[] = [];
  const buttonAudio = new URL("/sounds/uhk-soft.mp3", page.url()).href;
  await page.route("**/*", (route) => {
    const request = route.request();
    // La aplicación precarga este archivo local al hidratarse.
    if (request.method() === "GET" && request.url() === buttonAudio) {
      return route.continue();
    }
    if (["fetch", "xhr"].includes(request.resourceType())) {
      requests.push(request.url());
      return route.abort();
    }
    return route.continue();
  });

  const dialog = page.getByRole("dialog");
  const link = dialog.getByLabel("Enlace de compra");
  const save = dialog.getByRole("button", { name: "Guardar regalo" });
  const status = dialog.getByRole("status", { includeHidden: true });
  const original = "https://www.oechsle.pe/libro/p";
  await addGiftButton(page).click();
  await dialog.getByLabel("Nombre del regalo").fill("Libro");
  await nextStep(page);
  await dialog.getByLabel("Descripción").fill("Tapa dura");
  await dialog
    .getByLabel("Subir foto")
    .setInputFiles("public/plantillas/bosque.webp");
  await expect(dialog.getByLabel("Cambiar foto")).toBeVisible();
  await nextStep(page);
  await dialog.getByLabel("Tienda").fill("Librería");
  await pasteLink(link, original);
  await expect(link).toHaveValue(original);
  await expect(status).toBeEmpty();
  await save.click();
  const book = page.getByRole("listitem").filter({ hasText: "Libro" });
  await expect(book.getByRole("link")).toHaveAttribute("href", original);
  const image = book.getByRole("img", { name: "Foto del regalo" });
  const savedPhoto = await image.getAttribute("src");

  await addGiftButton(page).click();
  await dialog.getByLabel("Nombre del regalo").fill("Reloj");
  await nextStep(page);
  await nextStep(page);
  await pasteLink(link, `${shop}/reloj`);
  await expect(status).toBeEmpty();
  await save.click();
  await expect(
    page.getByRole("listitem").last().getByRole("link")
  ).toHaveAttribute("href", `${shop}/reloj`);

  await page.getByRole("button", { name: "Editar Libro" }).click();
  await nextStep(page);
  await nextStep(page);
  await pasteLink(link, `${shop}/libro`);
  await expect(status).toBeEmpty();
  await dialog.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(book.getByRole("link", { name: "Librería" })).toHaveAttribute(
    "href",
    `${shop}/libro`
  );
  await expect(book.getByText("Tapa dura")).toBeVisible();
  await expect(image).toHaveAttribute("src", savedPhoto ?? "");
  expect(requests).toEqual([]);
});

test("si CORS bloquea la tienda, conserva el enlace y permite guardar a mano", async ({
  page,
}) => {
  await page.route(`${shop}/libro`, (route) =>
    route.fulfill({
      body: "<title>Nombre inaccesible</title>",
      contentType: "text/html",
      headers: blockedCors,
    })
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Pegar un enlace" }).click();
  await pasteLink(page.getByLabel(entryName), `${shop}/libro`);
  const dialog = page.getByRole("dialog");
  const link = dialog.getByLabel("Enlace de compra");
  const name = dialog.getByLabel("Nombre del regalo");
  await expect(dialog.getByRole("status")).toContainText(
    "No pudimos leer esta tienda."
  );
  await name.fill("Libro ilustrado");
  await nextStep(page);
  await nextStep(page);
  await expect(link).toHaveValue(`${shop}/libro`);
  await previousStep(page);
  await previousStep(page);
  await expect(name).toHaveValue("Libro ilustrado");
  await nextStep(page);
  await nextStep(page);
  await dialog.getByRole("button", { name: "Guardar regalo" }).click();
  await expect(page.getByRole("listitem").getByRole("link")).toHaveAttribute(
    "href",
    `${shop}/libro`
  );
});

test("conserva los datos de la tienda cuando su foto no permite la exportación", async ({
  page,
}) => {
  await page.route(`${shop}/mochila`, (route) =>
    route.fulfill({
      body: `<meta property="og:title" content="Mochila">
        <meta property="og:site_name" content="Excursiones">
        <meta property="og:image" content="/sin-cors.svg">`,
      contentType: "text/html",
      headers: cors,
    })
  );
  await page.route(`${shop}/sin-cors.svg`, (route) =>
    route.fulfill({
      body: photo,
      contentType: "image/svg+xml",
      headers: blockedCors,
    })
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Pegar un enlace" }).click();
  await pasteLink(
    page.getByRole("textbox", { name: entryName }),
    `${shop}/mochila`
  );
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("status")).toContainText(
    "Puedes usar una foto local o la ilustración navideña."
  );
  await expect(dialog.getByLabel("Nombre del regalo")).toHaveValue("Mochila");
  await nextStep(page);
  await expect(dialog.getByLabel("Subir foto")).toBeEnabled();
  await nextStep(page);
  await expect(dialog.getByLabel("Tienda")).toHaveValue("Excursiones");
  await dialog.getByRole("button", { name: "Guardar regalo" }).click();
  await expect(
    page.getByRole("listitem").getByRole("img", { name: "Regalo navideño" })
  ).toBeVisible();
});

test("permite guardar los datos disponibles si la foto tarda demasiado", async ({
  page,
}) => {
  await page.clock.install();
  await page.route(`${shop}/gorro`, (route) =>
    route.fulfill({
      body: '<title>Gorro</title><meta property="og:image" content="/lenta.svg">',
      contentType: "text/html",
      headers: cors,
    })
  );
  await page.route(`${shop}/lenta.svg`, () => undefined);
  await page.goto("/");
  await page.getByRole("button", { name: "Pegar un enlace" }).click();
  await pasteLink(
    page.getByRole("textbox", { name: entryName }),
    `${shop}/gorro`
  );
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("status")).toHaveText(
    "Preparando la foto de la tienda…"
  );
  await page.clock.fastForward(11_000);
  await expect(dialog.getByRole("status")).toContainText(
    "No pudimos preparar la foto"
  );
  await expect(dialog.getByLabel("Nombre del regalo")).toHaveValue("Gorro");
  await dialog.getByRole("button", { name: "Guardar ahora" }).click();
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText(
    "Gorro"
  );
});

test("ignora lecturas canceladas y conserva las correcciones durante una lectura", async ({
  page,
}) => {
  const oldLink = `${shop}/anterior`;
  const newLink = `${shop}/actual`;
  const currentResponse = Promise.withResolvers<void>();
  await page.route(oldLink, () => undefined);
  await page.route(newLink, async (route) => {
    await currentResponse.promise;
    await route.fulfill({
      body: `<title>Nombre de la tienda</title>
        <meta property="og:site_name" content="Tienda actual">`,
      contentType: "text/html",
      headers: cors,
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Pegar un enlace" }).click();
  const opening = page.waitForRequest(oldLink);
  await pasteLink(page.getByRole("textbox", { name: entryName }), oldLink);
  await opening;
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("status")).toHaveText(
    "Leyendo los datos de la tienda…"
  );

  const canceled = page.waitForEvent(
    "requestfailed",
    (request) => request.url() === oldLink
  );
  const reading = page.waitForRequest(newLink);
  const link = dialog.getByLabel("Enlace de compra");
  await dialog.getByRole("button", { name: "Revisar enlace" }).click();
  await pasteLink(link, newLink);
  await canceled;
  await reading;
  const name = dialog.getByLabel("Nombre del regalo");
  await previousStep(page);
  await previousStep(page);
  await name.fill("Mi nombre del regalo");
  currentResponse.resolve();
  await expect(dialog.getByRole("status")).toContainText("Revisa los datos");
  await expect(name).toHaveValue("Mi nombre del regalo");
  await dialog.getByRole("button", { name: "Revisar enlace" }).click();
  await expect(dialog.getByLabel("Tienda")).toHaveValue("Tienda actual");

  const readingAgain = page.waitForRequest(oldLink);
  await pasteLink(link, oldLink);
  await readingAgain;
  const closed = page.waitForEvent(
    "requestfailed",
    (request) => request.url() === oldLink
  );
  await dialog.getByRole("button", { name: "Cerrar" }).click();
  await closed;
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("textbox", { name: entryName })).toBeFocused();
  await page.getByRole("button", { name: "Escribir a mano" }).click();
  await addGiftButton(page).click();
  await expect(name).toBeEmpty();
  await name.fill("Otro regalo");
  await nextStep(page);
  await nextStep(page);
  await expect(link).toBeEmpty();
});

test("conserva las sugerencias si no se puede leer el enlace corregido al pegarlo", async ({
  page,
}) => {
  const corrected = `${shop}/reno`;
  const original = `${corrected}?ref=promo`;
  await page.route(original, (route) =>
    route.fulfill({
      body: '<title>Reno</title><meta property="og:site_name" content="Polo">',
      contentType: "text/html",
      headers: cors,
    })
  );
  await page.route(corrected, (route) => route.abort());
  await page.goto("/");
  await page.getByRole("button", { name: "Pegar un enlace" }).click();
  await pasteLink(page.getByLabel(entryName), original);
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Nombre del regalo")).toHaveValue("Reno");
  await dialog.getByRole("button", { name: "Revisar enlace" }).click();
  await pasteLink(dialog.getByLabel("Enlace de compra"), corrected);
  await expect(dialog.getByRole("status")).toContainText("No pudimos leer");
  expect(await dialog.getByLabel("Tienda").inputValue()).toBe("Polo");
  await dialog.getByRole("button", { name: "Guardar regalo" }).click();
  await expect(page.getByRole("heading", { name: "Reno" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Polo" })).toHaveAttribute(
    "href",
    corrected
  );
});
