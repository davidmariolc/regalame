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
  await expect(page).toHaveTitle("Regálame | Mi lista de regalos navideños");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Mi lista de regalos navideños"
  );
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(255, 249, 235)"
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
