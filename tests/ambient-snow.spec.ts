import { expect, test } from "@playwright/test";

test("la nieve queda detrás de la carta y se puede desactivar con el teclado", async ({
  page,
}) => {
  await page.goto("/");
  const snow = page.locator("canvas[inert]");
  await expect(snow).toHaveCSS("pointer-events", "none");
  await expect(snow).toHaveCSS("position", "fixed");
  await expect(snow).toHaveCSS("z-index", "-10");
  const help = page.getByRole("button", { name: "Cómo funciona" });
  const toggle = page.getByRole("checkbox", { name: "Mostrar nieve" });
  const sounds = page.getByRole("checkbox", { name: "Sonidos de los botones" });
  await help.press("Enter");
  await expect(toggle).toBeChecked();
  await toggle.press("Space");
  await expect(toggle).toBeFocused();
  await expect(snow).toHaveCount(0);
  await expect(sounds).toBeChecked();
  await page.reload();
  await help.click();
  await expect(toggle).not.toBeChecked();
  await expect(snow).toHaveCount(0);
  await toggle.check();
  await expect(snow).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Tu nombre").fill("Luz");
  await page.getByRole("button", { name: "Anotar mi primer regalo" }).click();
  await expect(page.getByLabel("Nombre del regalo")).toBeVisible();
});

test("reducir el movimiento detiene la nieve sin cambiar la preferencia", async ({
  page,
}) => {
  await page.goto("/");
  const snow = page.locator("canvas[inert]");
  await expect(snow).toBeVisible();
  await page.getByRole("button", { name: "Cómo funciona" }).click();
  const toggle = page.getByRole("checkbox", { name: "Mostrar nieve" });
  await toggle.uncheck();
  await toggle.check();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(snow).toHaveCount(0);
  await expect(toggle).toBeDisabled();
  await expect(toggle).not.toBeChecked();
  await expect(toggle).toHaveAccessibleDescription(
    "La nieve está en pausa porque tu dispositivo reduce el movimiento."
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(toggle).toBeChecked();
  await expect(snow).toBeVisible();
});
