import { availableParallelism } from "node:os";

/**
 * The most test files a run opens at once, so several runs on one machine (other agents, other
 * worktrees) stay fast enough for the tests' timeouts.
 */
const mostFilesAtOnce = 4;

/**
 * Vitest's own default below the cap, one fewer than the cores and at least 1, so a small
 * machine such as a 1-core CI runner keeps the value it had.
 */
const maxWorkers = Math.min(
  mostFilesAtOnce,
  Math.max(availableParallelism() - 1, 1),
);

/**
 * The Vitest browser-mode settings every package with browser tests shares. Spread it into a
 * config's `test`. The config passes Playwright's provider, `playwright()`, because only the
 * packages depend on `@vitest/browser-playwright`, which the repo root cannot import.
 */
export function browserTests<Provider>(provider: Provider) {
  return {
    maxWorkers,
    // Parallel runs (other worktrees) take the next free port instead of failing.
    api: { strictPort: false },
    browser: {
      enabled: true,
      headless: true,
      provider,
      instances: [{ browser: "chromium" as const }],
    },
  };
}
