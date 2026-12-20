import { expect, type Locator, test } from "@playwright/test";
import { addGiftButton, nextStep } from "./gift-actions";

test("permite previsualizar una lista firmada y cambiar de plantilla sin modificar los regalos", async ({
  page,
}) => {
  await page.goto("/");
  const open = page.getByRole("button", { name: "Ver mi lista de regalos" });
  await expect(open).toHaveCount(0);
  await expect(addGiftButton(page)).toHaveText("Anotar mi primer regalo");

  await page.getByLabel("Tu nombre").fill("Luz");
  await addGiftButton(page).click();
  await page.getByLabel("Nombre del regalo").fill("Abrigo");
  await nextStep(page);
  await page.getByLabel("Descripción").fill("Verde, talla M");
  await nextStep(page);
  await page.getByLabel("Tienda").fill("Casa de invierno");
  await page.getByRole("button", { name: "Guardar regalo" }).click();
  await open.click();

  const preview = page.getByRole("dialog", { name: "Vista previa" });
  await expect(preview.getByText("1 regalo · 1 página")).toBeVisible();
  await expect(
    preview.getByRole("navigation", { name: "Páginas de la copia" })
  ).toHaveCount(0);
  await expect(
    preview.getByRole("heading", { name: "Mi lista de regalos navideños" })
  ).toBeVisible();
  await expect(preview.getByText("Con cariño, Luz")).toBeVisible();
  await expect(preview.getByText("Regalitos", { exact: true })).toBeVisible();
  await expect(preview.getByRole("img", { name: "Papá Noel" })).toBeVisible();
  const gift = preview.getByRole("listitem");
  const getSize = (element: HTMLElement) => [
    element.offsetWidth,
    element.offsetHeight,
  ];
  const original = await gift.evaluate(getSize);
  await preview.getByRole("button", { name: "Bosque" }).click();
  await expect(preview.getByRole("img", { name: "Reno" })).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await preview.getByRole("button", { name: "Nochebuena" }).click();
  await expect(
    preview.getByRole("img", { name: "Muñeco de nieve" })
  ).toBeVisible();
  await expect(
    preview.getByRole("button", { name: "Nochebuena", pressed: true })
  ).toBeVisible();
  expect(await gift.evaluate(getSize)).toEqual(original);
  const rotation = await preview
    .getByRole("img", { name: "Muñeco de nieve" })
    .evaluate(async (image) => {
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      );
      return (
        image.parentElement && getComputedStyle(image.parentElement).transform
      );
    });
  expect(rotation).toBe("none");
  await expect(
    gift.getByRole("img", { name: "Regalo navideño" })
  ).toBeVisible();
  await expect(gift.getByRole("heading", { name: "Abrigo" })).toBeVisible();
  await expect(gift.getByText("Verde, talla M")).toBeVisible();
  await expect(gift.getByText("Casa de invierno")).toBeVisible();
  const zoom = preview.getByRole("button", { name: "Ampliar vista previa" });
  await zoom.press("Enter");
  await expect(
    preview.getByRole("button", { name: "Reducir vista" })
  ).toBeFocused();
  expect((await gift.evaluate(getSize))[0]).toBeGreaterThan(original[0]);
  await expect(gift.getByText("Verde, talla M")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(zoom).toBeFocused();
  await expect(
    preview.getByRole("button", { name: "Nochebuena", pressed: true })
  ).toBeVisible();
  expect(await gift.evaluate(getSize)).toEqual(original);
  await preview.getByRole("button", { name: "Volver al editor" }).click();
  await expect(preview).toBeHidden();
  await expect(open).toBeFocused();
  await expect(page.getByRole("listitem").getByRole("heading")).toHaveText(
    "Abrigo"
  );
});

async function expectReadablePage(
  paper: Locator,
  names: string[],
  giftCount: number
) {
  await expect(paper.getByRole("listitem").getByRole("heading")).toHaveText(
    names
  );
  const pageBounds = await paper.boundingBox();
  expect(pageBounds?.width).toBeCloseTo((pageBounds?.height ?? 0) * 0.8, 0);

  const layout = await paper.getByRole("listitem").evaluateAll((cards) => {
    const rows = new Map<number, number>();
    const clipped: (string | null)[] = [];
    const photoLayouts: string[] = [];
    for (const card of cards) {
      const bounds = card.getBoundingClientRect();
      const image = card
        .querySelector("img")
        ?.parentElement?.getBoundingClientRect();
      const title = card.querySelector("h3")?.getBoundingClientRect();
      if (
        image &&
        title &&
        image.right <= title.left &&
        image.width > title.width
      ) {
        photoLayouts.push("izquierda ampliada");
      } else if (image && title && image.bottom <= title.top) {
        photoLayouts.push("arriba");
      }
      rows.set(bounds.top, (rows.get(bounds.top) ?? 0) + 1);
      for (const text of card.querySelectorAll("h3, p")) {
        const range = document.createRange();
        range.selectNodeContents(text);
        const letters = range.getBoundingClientRect();
        const overlapsPhoto =
          image && letters.top < image.bottom && letters.left < image.right;
        if (
          letters.bottom > bounds.bottom ||
          letters.right > bounds.right ||
          overlapsPhoto
        ) {
          clipped.push(text.textContent);
        }
      }
    }
    return { clipped, photoLayouts, rows: [...rows.values()] };
  });
  expect(layout.clipped).toEqual([]);
  if (giftCount >= 4) {
    const expected = giftCount > 4 ? "izquierda ampliada" : "arriba";
    expect(layout.photoLayouts).toEqual(names.map(() => expected));
  }
  const expectedRows = [[], [1], [2], [2, 1], [2, 2], [2, 2, 1], [2, 2, 2]];
  expect(layout.rows).toEqual(expectedRows[names.length]);
}

test("pagina de uno a treinta regalos y conserva las fotos y los textos completos", async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const open = page.getByRole("button", { name: "Ver mi lista de regalos" });
  const add = addGiftButton(page);
  const preview = page.getByRole("dialog", { name: "Vista previa" });
  const paper = preview.getByRole("article", {
    name: "Página de la vista previa",
  });
  const next = preview.getByRole("button", { name: "Página siguiente" });
  const previous = preview.getByRole("button", { name: "Página anterior" });
  const pageNumber = preview
    .getByRole("navigation", { name: "Páginas de la copia" })
    .getByRole("status");
  const description = "W".repeat(100);
  const store = "W".repeat(30);
  const names: string[] = [];

  for (let number = 1; number <= 30; number += 1) {
    const hasPhoto = number === 1 || number === 30;
    const name = hasPhoto ? `${number}`.padEnd(60, "W") : `Regalo ${number}`;
    names.push(name);
    // biome-ignore lint/performance/noAwaitInLoops: Cada regalo se guarda antes de abrir el siguiente formulario.
    await add.click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Nombre del regalo").fill(name);
    if (hasPhoto) {
      const dimensions =
        number === 1 ? 'width="600" height="300"' : 'width="300" height="600"';
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" ${dimensions}><rect width="100%" height="100%" fill="green"/></svg>`;
      await nextStep(page);
      await form.getByLabel("Descripción").fill(description);

      await form.getByLabel("Subir foto").setInputFiles({
        buffer: Buffer.from(svg),
        mimeType: "image/svg+xml",
        name: "regalo.svg",
      });
      await expect(
        form.getByRole("img", { name: "Foto del regalo" })
      ).toBeVisible();
      await nextStep(page);
      await form.getByLabel("Tienda").fill(store);
    }
    await form
      .getByRole("button", {
        name: hasPhoto ? "Guardar regalo" : "Guardar ahora",
      })
      .click();
    await expect(form).toBeHidden();

    if (![1, 2, 4, 5, 6, 7, 8, 30].includes(number)) {
      continue;
    }
    await open.click();
    await expectReadablePage(paper, names.slice(0, 6), number);
    await expect(paper.getByText("Con cariño,", { exact: false })).toHaveCount(
      0
    );
    if (number > 6) {
      const total = Math.ceil(number / 6);
      await expect(pageNumber).toHaveText(`Página 1 de ${total}`);
      await expect(previous).toBeDisabled();
      for (let index = 1; index < total; index += 1) {
        // biome-ignore lint/performance/noAwaitInLoops: La navegación recorre las páginas en orden.
        await next.click();
        await expect(pageNumber).toHaveText(`Página ${index + 1} de ${total}`);
        await expect(
          paper.getByText(`${index + 1} / ${total}`, { exact: true })
        ).toBeVisible();
        await expectReadablePage(
          paper,
          names.slice(index * 6, (index + 1) * 6),
          number
        );
      }
      await expect(next).toBeDisabled();
      if (number === 7) {
        await preview
          .getByRole("button", { name: "Ampliar vista previa" })
          .click();
        await expect(pageNumber).toHaveText("Página 2 de 2");
        await previous.click();
        await preview.getByRole("button", { name: "Reducir vista" }).click();
        await expect(pageNumber).toHaveText("Página 1 de 2");
        await expectReadablePage(paper, names.slice(0, 6), number);
      }
    }

    if (number === 6 || number === 30) {
      const photo = paper.getByRole("img", { name: "Foto del regalo" });
      await expect(photo).toHaveCSS("object-fit", "contain");
      const ratio = await photo.evaluate(async (image: HTMLImageElement) => {
        await image.decode();
        return image.naturalWidth / image.naturalHeight;
      });
      expect(ratio).toBe(number === 6 ? 2 : 0.5);
      await expect(paper.getByText(description, { exact: true })).toBeVisible();
      await expect(paper.getByText(store, { exact: true })).toBeVisible();
    }
    await page.keyboard.press("Escape");
    await expect(preview).toBeHidden();
  }
  expect(errors).toEqual([]);
});
