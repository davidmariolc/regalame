import { expect, test } from "@playwright/test";

test("el sonido sigue la pulsación y se omite al cancelar o repetir", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const { decodeAudioData } = AudioContext.prototype;
    AudioContext.prototype.decodeAudioData = async function decode(bytes) {
      const buffer = await decodeAudioData.call(this, bytes);
      performance.mark("decoded");
      return buffer;
    };
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function play(...args) {
      performance.mark("sound");
      start.apply(this, args);
    };
  });
  const sounds = () =>
    page.evaluate(() => performance.getEntriesByName("sound").length);
  await page.goto("/");
  await page.waitForFunction(
    () => performance.getEntriesByName("decoded").length
  );
  const help = page.getByRole("button", { name: "Cómo funciona" });
  await help.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await help.hover();
  expect(await sounds()).toBe(0);
  await page.mouse.down();
  await expect.poll(sounds).toBe(1);
  await page.mouse.up();
  await expect.poll(sounds).toBe(2);
  const setting = page.getByRole("checkbox", {
    name: "Sonidos de los botones",
  });
  await expect(setting).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();

  await help.evaluate((button) => {
    function dispatch(type: string) {
      button.dispatchEvent(
        new PointerEvent(type, {
          isPrimary: true,
          pointerId: 7,
          pointerType: "touch",
        })
      );
    }
    dispatch("pointerdown");
    dispatch("pointercancel");
    dispatch("pointerup");
    dispatch("pointerdown");
    dispatch("pointerup");
  });
  expect(await sounds()).toBe(3);
  await help.press("Enter");
  await setting.uncheck();
  await page.getByRole("button", { exact: true, name: "Cerrar" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await sounds()).toBe(3);
  await page.reload();
  await help.click();
  await expect(setting).not.toBeChecked();
});

test("con movimiento reducido los sonidos se activan solo a petición", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const files: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(".mp3")) {
      files.push(request.url());
    }
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Cómo funciona" }).click();
  const setting = page.getByRole("checkbox", {
    name: "Sonidos de los botones",
  });
  await expect(setting).not.toBeChecked();
  expect(files).toHaveLength(0);
  await setting.press("Space");
  await expect(setting).toBeChecked();
  await expect.poll(() => files.length).toBe(1);
});

test("si el audio no está disponible, los botones siguen funcionando", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*.mp3", (route) => route.abort());
  const failed = page.waitForEvent("requestfailed", (request) =>
    request.url().endsWith(".mp3")
  );
  await page.goto("/");
  await failed;
  await page.getByRole("button", { name: "Pegar un enlace" }).click();
  await expect(page.getByLabel("Pega el enlace del regalo")).toBeFocused();
  await page.getByRole("button", { name: "Escribir a mano" }).click();
  await page.getByRole("button", { name: "Anotar mi primer regalo" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(errors).toEqual([]);
});
