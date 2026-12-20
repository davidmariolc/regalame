import { expect, test } from "@playwright/test";

test("la portada en español carga con estilos desde la exportación estática", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => errors.push(request.url()));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      errors.push(response.url());
    }
  });

  await page.goto("/");
  await expect(page).toHaveTitle("Regalitos | Mi lista de regalos navideños");
  await expect(page.getByRole("banner")).toContainText("Regalitos");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toHaveText("Made with ♥️ by davidmariolc");
  const profile = footer.getByRole("link", { name: "davidmariolc" });
  await expect(profile).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/davidmariolc/"
  );
  await expect(profile).toHaveAttribute("target", "_blank");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    "href",
    "/regalitos.svg"
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Querido Papá Noel,"
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
    "font-family",
    "Georgia, serif"
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);
  await page
    .getByRole("button", { name: "Cómo funciona" })
    .click({ timeout: 5000 });
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(errors).toEqual([]);
});

test.describe("Vista previa al compartir el sitio", () => {
  test.use({ javaScriptEnabled: false });

  test("la exportación incluye la postal de Regalitos para Open Graph y X", async ({
    page,
    request,
  }) => {
    await page.goto("/");
    const site = "https://regalitos.davidmariolc.dev";
    const image = new URL("og-regalitos.png", site);
    const meta = (key: string) =>
      page.locator(`head meta[property="${key}"], head meta[name="${key}"]`);

    await expect(meta("og:url")).toHaveAttribute("content", site);
    await expect(meta("og:title")).toHaveAttribute(
      "content",
      await page.title()
    );
    await expect(meta("og:image")).toHaveAttribute("content", image.href);
    expect(await meta("og:image:alt").getAttribute("content")).toBeTruthy();
    await expect(meta("twitter:card")).toHaveAttribute(
      "content",
      "summary_large_image"
    );
    await expect(meta("twitter:image")).toHaveAttribute("content", image.href);

    const response = await request.get(image.pathname);
    expect(response.headers()["content-type"]).toBe("image/png");
    const png = await response.body();
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });
});
