import { defineConfig } from "@playwright/test";

// A port of its own, so a development server on 3000 (or the core Lab on 3917) can keep running.
const BASE_URL = "http://127.0.0.1:3918";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    // biome-ignore lint/style/useNamingConvention: Playwright option name
    baseURL: BASE_URL,
    actionTimeout: 10_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // `pnpm test:e2e` builds first; the tests run against the production server.
  webServer: {
    command: "pnpm exec next start --hostname 127.0.0.1 --port 3918",
    url: BASE_URL,
    timeout: 60_000,
    reuseExistingServer: false,
  },
});
