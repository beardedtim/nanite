import { defineConfig } from "vitest/config";

// Each test makes its own database, which takes a moment on a busy machine.
const databaseTestMs = 30_000;

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    exclude: ["node_modules/**"],
    environment: "node",
    // A test may change the working directory, which worker threads cannot.
    pool: "forks",
    globalSetup: ["test/globalSetup.ts"],
    testTimeout: databaseTestMs,
    hookTimeout: databaseTestMs,
  },
});
