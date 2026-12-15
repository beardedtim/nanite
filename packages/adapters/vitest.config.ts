import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { browserTests } from "../../vitest.browser.config.mjs";

// Each contract test makes its own database, which takes a moment on a busy
// machine.
const databaseTestMs = 30_000;

export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      {
        test: {
          // `pnpm test`: the adapters in Chromium.
          name: "browser",
          include: ["**/*.test.ts", "**/*.test.tsx"],
          exclude: ["node_modules/**", "**/*.contract.test.ts"],
          ...browserTests(playwright()),
        },
      },
      {
        test: {
          // `pnpm test:slow`: the client adapters against the real API, on a
          // real database. Needs Docker.
          name: "contract",
          include: ["**/*.contract.test.ts"],
          exclude: ["node_modules/**"],
          environment: "node",
          pool: "forks",
          globalSetup: ["http/test/globalSetup.ts"],
          testTimeout: databaseTestMs,
          hookTimeout: databaseTestMs,
        },
      },
    ],
  },
});
