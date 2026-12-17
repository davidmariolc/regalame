import { defineConfig } from "@playwright/test";

const address = "127.0.0.1:4174";
const baseURL = `http://${address}`;

export default defineConfig({
  projects: [
    { name: "móvil", use: { viewport: { height: 844, width: 390 } } },
    { name: "escritorio", use: { viewport: { height: 900, width: 1440 } } },
  ],
  testDir: "./tests",
  use: { baseURL },
  webServer: {
    command: `serve out -l tcp://${address}`,
    url: baseURL,
  },
});
