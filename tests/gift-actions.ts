import type { Page } from "@playwright/test";

const addGiftLabel = /^Anotar (mi primer|otro) regalo$/;

export function addGiftButton(page: Page) {
  return page.getByRole("button", { name: addGiftLabel });
}
