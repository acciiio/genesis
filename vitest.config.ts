import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  optimizeDeps: {
    include: [
      "@testing-library/react",
      "@testing-library/user-event",
      "react/jsx-runtime",
      "react-dom/client",
    ],
  },
  test: {
    testTimeout: 10_000,
    projects: [
      // Repository rules that read files: routes, public APIs, dependencies.
      { extends: true, test: { name: "node", include: ["tests/**/*.test.ts"] } },
      {
        extends: true,
        resolve: {
          // Next's Link and router hooks need the App Router; component tests swap in stand-ins.
          alias: {
            "next/link": fileURLToPath(new URL("./tests/mocks/next-link.tsx", import.meta.url)),
            "next/navigation": fileURLToPath(
              new URL("./tests/mocks/next-navigation.ts", import.meta.url),
            ),
          },
        },
        test: {
          name: "browser",
          include: ["tests/**/*.test.tsx"],
          setupFiles: ["./tests/setup.ts"],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: "chromium" }],
            // Desktop by default; mobile tests resize with `page.viewport` (sidebar breakpoint: 768px).
            viewport: { width: 1280, height: 800 },
            screenshotFailures: false,
          },
        },
      },
    ],
    coverage: {
      provider: "v8",
      reportOnFailure: true,
      include: ["src/**/*.{ts,tsx}"],
      thresholds: { 100: true },
      reporter: ["text", "html", "json-summary"],
    },
  },
});
