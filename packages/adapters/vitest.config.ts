import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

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
          // Parallel runs (other worktrees) take the next free port instead of failing.
          api: { strictPort: false },
          include: ["**/*.test.ts", "**/*.test.tsx"],
          exclude: ["node_modules/**", "**/*.contract.test.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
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
