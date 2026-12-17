import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4173";

export default defineConfig({
  projects: [
    { name: "móvil", use: { viewport: { height: 844, width: 390 } } },
    { name: "escritorio", use: { viewport: { height: 900, width: 1440 } } },
  ],
  testDir: "./tests",
  use: { baseURL },
  webServer: { command: "npm run preview", url: baseURL },
});
