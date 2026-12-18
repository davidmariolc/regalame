import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";

async function download(page: Page, link: Locator, filename: string) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    link.click(),
  ]);
  expect(file.suggestedFilename()).toBe(filename);
  return readFile(await file.path());
}

function expectPng(file: Uint8Array) {
  const image = Buffer.from(file);
  expect(image.subarray(0, 8)).toEqual(
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  );
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([
    1080, 1350,
  ]);
}

test("descarga una página PNG de 1080 por 1350", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Agregar manualmente" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Nombre del regalo").fill("Abrigo");
  await form.getByRole("button", { name: "Guardar regalo" }).click();
  await page.getByRole("button", { name: "Vista previa" }).click();
  const preview = page.getByRole("dialog", { name: "Vista previa" });
  await preview.getByRole("button", { name: "Generar PNG" }).click();
  expectPng(
    await download(
      page,
      preview.getByRole("link", { exact: true, name: "Descargar PNG" }),
      "regalame-pagina-01.png"
    )
  );
});

test("genera todas las páginas en orden y coloca los enlaces en el PDF", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const preview = page.getByRole("dialog", { name: "Vista previa" });
  const countBySize = new Map([
    [1, 1],
    [6, 1],
    [7, 2],
    [12, 2],
    [13, 3],
    [30, 5],
  ]);
  const purchaseLinks = new Map([
    [1, "https://tienda.example/abrigo"],
    [7, "https://otra.example/botas?color=rojo%20claro"],
    [30, "http://tienda.example/patines"],
  ]);

  for (let number = 1; number <= 30; number += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: Cada regalo pasa por el editor en el orden elegido.
    await page.getByRole("button", { name: "Agregar manualmente" }).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Nombre del regalo").fill(`Regalo ${number}`);
    const purchaseLink = purchaseLinks.get(number);
    if (purchaseLink) {
      await form.getByLabel("Enlace de compra").fill(purchaseLink);
    }
    await form.getByRole("button", { name: "Guardar regalo" }).click();
    await expect(form).toBeHidden();

    const total = countBySize.get(number);
    if (!total) {
      continue;
    }
    await page.getByRole("button", { name: "Vista previa" }).click();
    await preview.getByRole("button", { name: "Generar PNG" }).click();
    if (total === 1) {
      expectPng(
        await download(
          page,
          preview.getByRole("link", { exact: true, name: "Descargar PNG" }),
          "regalame-pagina-01.png"
        )
      );
    } else {
      const archive = await download(
        page,
        preview.getByRole("link", { name: "Descargar todos los PNG (ZIP)" }),
        "regalame-paginas.zip"
      );
      const images = unzipSync(archive);
      const names = Array.from(
        { length: total },
        (_, index) => `regalame-pagina-0${index + 1}.png`
      );
      expect(Object.keys(images)).toEqual(names);
      for (const png of Object.values(images)) {
        expectPng(png);
      }
      const viewport = page.viewportSize();
      if (number === 30 && viewport) {
        await page.setViewportSize({ height: 320, width: 568 });
        const frame = preview.getByRole("region", {
          name: "Página desplazable",
        });
        expect((await frame.boundingBox())?.height).toBeGreaterThan(150);
      }
      const lastPage = await download(
        page,
        preview.getByRole("link", { name: `Descargar PNG, página ${total}` }),
        names[total - 1]
      );
      if (number === 30 && viewport) {
        await page.setViewportSize(viewport);
      }
      expect(lastPage).toEqual(Buffer.from(images[names[total - 1]]));
    }

    await preview.getByRole("button", { name: "Generar PDF" }).click();
    const pdf = await download(
      page,
      preview.getByRole("link", { name: "Descargar PDF" }),
      "regalame.pdf"
    );
    const content = pdf.toString("latin1");
    expect(content.startsWith("%PDF-")).toBe(true);
    expect(content.match(/\/Type \/Page\b/g)).toHaveLength(total);
    expect(
      content.match(/\/MediaBox \[0 0 810\.?0* 1012\.5\d*\]/g)
    ).toHaveLength(total);
    expect(
      Array.from(
        content.matchAll(/\/S \/URI \/URI \(([^)]+)\)/g),
        ([, url]) => url
      )
    ).toEqual(
      Array.from(purchaseLinks.entries())
        .filter(([position]) => position <= number)
        .map(([, url]) => url)
    );
    if (number === 30) {
      await info.attach("copia-de-30-regalos", {
        body: pdf,
        contentType: "application/pdf",
      });
    }
    await preview.getByRole("button", { name: "Volver al editor" }).click();
  }
});

async function comparePreview(page: Page, paper: Locator, png: Buffer) {
  const screenshot = await paper.screenshot({ animations: "disabled" });
  const differences = await page.evaluate(
    async ([reference, exported]) => {
      async function load(base64: string) {
        const image = new Image();
        image.src = `data:image/png;base64,${base64}`;
        await image.decode();
        return image;
      }
      const [previewImage, copyImage] = await Promise.all([
        load(reference),
        load(exported),
      ]);
      const canvas = document.createElement("canvas");
      canvas.width = previewImage.width;
      canvas.height = previewImage.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        throw new Error("Canvas no disponible");
      }
      function pixels(image: HTMLImageElement) {
        context?.clearRect(0, 0, canvas.width, canvas.height);
        context?.drawImage(image, 0, 0, canvas.width, canvas.height);
        return (
          context?.getImageData(0, 0, canvas.width, canvas.height).data ?? []
        );
      }
      const previewPixels = pixels(previewImage);
      const copyPixels = pixels(copyImage);
      let different = 0;
      for (let i = 0; i < previewPixels.length; i += 4) {
        const distance =
          Math.abs(previewPixels[i] - copyPixels[i]) +
          Math.abs(previewPixels[i + 1] - copyPixels[i + 1]) +
          Math.abs(previewPixels[i + 2] - copyPixels[i + 2]);
        different += Number(distance > 100);
      }
      return (different * 4) / previewPixels.length;
    },
    [screenshot.toString("base64"), png.toString("base64")]
  );
  // La tipografía y los bordes se rasterizan a resoluciones diferentes.
  expect(differences).toBeLessThan(0.06);
}

test("conserva las tres plantillas, la foto y la firma al descargar y volver a editar", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByLabel("Tu nombre").fill("María");
  await page.getByRole("button", { name: "Agregar manualmente" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Nombre del regalo").fill("Abrigo para Navidad");
  await form.getByLabel("Descripción").fill("Verde, con bolsillos y capucha");
  await form.getByLabel("Tienda").fill("Casa de invierno");
  await form.getByLabel("Subir foto").setInputFiles({
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#a4186b"/></svg>'
    ),
    mimeType: "image/svg+xml",
    name: "abrigo.svg",
  });
  await expect(
    form.getByRole("img", { name: "Foto del regalo" })
  ).toBeVisible();
  await form.getByRole("button", { name: "Guardar regalo" }).click();

  const open = page.getByRole("button", { name: "Vista previa" });
  const preview = page.getByRole("dialog", { name: "Vista previa" });
  const paper = preview.getByRole("article");
  const png = () =>
    download(
      page,
      preview.getByRole("link", { exact: true, name: "Descargar PNG" }),
      "regalame-pagina-01.png"
    );
  await open.click();
  const originals: Buffer[] = [];

  for (const template of ["Clásica", "Bosque", "Nochebuena"]) {
    // biome-ignore lint/performance/noAwaitInLoops: La misma vista previa selecciona una plantilla por vez.
    await preview.getByRole("button", { name: template }).click();
    await preview.getByRole("button", { name: "Generar PNG" }).click();
    const file = await png();
    originals.push(file);
    await comparePreview(page, paper, file);
    await preview.getByRole("button", { name: "Generar PDF" }).click();
    const pdf = await download(
      page,
      preview.getByRole("link", { name: "Descargar PDF" }),
      "regalame.pdf"
    );
    await info.attach(`${template}.png`, {
      body: file,
      contentType: "image/png",
    });
    await info.attach(`${template}.pdf`, {
      body: pdf,
      contentType: "application/pdf",
    });
  }

  const [, , original] = originals;
  await preview.getByRole("button", { name: "Volver al editor" }).click();
  await page
    .getByRole("button", { name: "Editar Abrigo para Navidad" })
    .click();
  await form.getByLabel("Nombre del regalo").fill("Botas para la nieve");
  await form.getByRole("button", { name: "Guardar cambios" }).click();
  await open.click();
  await preview.getByRole("button", { name: "Generar PNG" }).click();
  const edited = await png();
  expect(edited.equals(original)).toBe(false);
  await comparePreview(page, paper, edited);
});

test("muestra el progreso y permite reintentar tras fallar una ilustración", async ({
  page,
}) => {
  const picture = "**/plantillas/clasica.webp";
  const blocked = Promise.withResolvers<void>();
  await page.route(picture, async (route) => {
    await blocked.promise;
    await route.abort();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Agregar manualmente" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Nombre del regalo").fill("Patines");
  await form.getByRole("button", { name: "Guardar regalo" }).click();
  await page.getByRole("button", { name: "Vista previa" }).click();

  const preview = page.getByRole("dialog", { name: "Vista previa" });
  const generate = preview.getByRole("button", { name: "Generar PNG" });
  await generate.click();
  await expect(preview.getByRole("status")).toHaveText(
    "Preparando las páginas…"
  );
  await expect(generate).toBeDisabled();
  blocked.resolve();
  await expect(preview.getByRole("alert")).toContainText("reintentar");
  await page.unroute(picture);
  await generate.click();
  await expect(
    preview.getByRole("link", { exact: true, name: "Descargar PNG" })
  ).toBeVisible();
  await expect(preview.getByRole("heading", { name: "Patines" })).toBeVisible();
});
