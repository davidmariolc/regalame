import type { Page } from "@playwright/test";

const addGiftLabel = /^Anotar (mi primer|otro) regalo$/;

export function addGiftButton(page: Page) {
  return page.getByRole("button", { name: addGiftLabel });
}

export function nextStep(page: Page) {
  return page
    .getByRole("dialog")
    .getByRole("button", { name: "Continuar" })
    .click();
}

export function previousStep(page: Page) {
  return page
    .getByRole("dialog")
    .getByRole("button", { name: "Volver" })
    .click();
}
