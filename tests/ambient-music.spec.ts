import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    musicGain: GainNode;
    musicLoop: AudioBufferSourceNode;
  }
}

test("la música respeta el gesto, los fundidos, la pausa y la preferencia", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/sounds/sound.mp3")) {
      requests.push(request.url());
    }
  });
  await page.addInitScript(() => {
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function play(...args) {
      if (this.loop) {
        window.musicLoop = this;
        performance.mark("music-start");
      }
      start.apply(this, args);
    };
    const { createGain } = AudioContext.prototype;
    AudioContext.prototype.createGain = function create() {
      const gain = createGain.call(this);
      window.musicGain = gain;
      return gain;
    };
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const music = page.getByRole("button", { name: "Música de fondo" });
  const level = () => page.evaluate(() => window.musicGain.gain.value);
  const state = () => page.evaluate(() => window.musicLoop.context.state);
  const visibility = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, "hidden", { configurable: true, value });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);

  await page.keyboard.press("Tab");
  await expect(music).toBeFocused();
  await expect(music).toHaveAttribute("aria-pressed", "false");
  expect(requests).toHaveLength(0);
  await music.press("Space");
  await expect(music).toHaveAttribute("aria-pressed", "true");
  await page.waitForFunction(() => window.musicLoop);
  expect(
    await page.evaluate(
      () => window.musicLoop.loopEnd - window.musicLoop.loopStart
    )
  ).toBeCloseTo(24);
  await expect.poll(level).toBeCloseTo(0.1, 4);
  await visibility(true);
  await expect.poll(state).toBe("suspended");
  expect(await level()).toBeLessThan(0.002);
  await visibility(false);
  await expect.poll(level).toBeCloseTo(0.1, 4);
  expect(await state()).toBe("running");
  expect(
    await page.evaluate(
      () => performance.getEntriesByName("music-start").length
    )
  ).toBe(1);

  await page.reload();
  await expect(music).toHaveAttribute("aria-pressed", "true");
  expect(requests).toHaveLength(1);
  await page.getByRole("button", { name: "Cómo funciona" }).click();
  await page.waitForFunction(() => window.musicLoop);
  await expect(
    page.getByRole("checkbox", { name: "Sonidos de los botones" })
  ).not.toBeChecked();
  await page.keyboard.press("Escape");
  await music.press("Enter");
  await expect(music).toHaveAttribute("aria-pressed", "false");
  await expect.poll(state).toBe("suspended");
  await visibility(true);
  await visibility(false);
  expect(await state()).toBe("suspended");
  await page.reload();
  await expect(music).toHaveAttribute("aria-pressed", "false");
  expect(requests).toHaveLength(2);
});

test("un fallo al cargar la música permite reintentar y conserva los sonidos de los botones", async ({
  page,
}) => {
  await page.route("/sounds/sound.mp3", (route) => route.abort(), { times: 1 });
  await page.goto("/");
  const music = page.getByRole("button", { name: "Música de fondo" });
  await music.click();
  await expect(page.getByRole("banner").getByRole("status")).toContainText(
    "No se pudo reproducir"
  );
  await expect(music).toHaveAttribute("aria-pressed", "false");
  const loaded = page.waitForResponse("/sounds/sound.mp3");
  await music.click();
  expect((await loaded).ok()).toBeTruthy();
  await expect(music).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Cómo funciona" }).click();
  await expect(
    page.getByRole("checkbox", { name: "Sonidos de los botones" })
  ).toBeChecked();
});
