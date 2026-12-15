/**
 * The Vitest browser-mode settings every package with browser tests shares. Spread it into a
 * config's `test`. The config passes Playwright's provider, `playwright()`, because only the
 * packages depend on `@vitest/browser-playwright`; this file at the repo root imports nothing.
 */
export function browserTests<Provider>(provider: Provider) {
  return {
    // At most 4 test files run at once, however many cores the machine has, so several runs
    // on one machine (other agents, other worktrees) stay fast enough for the tests' timeouts.
    maxWorkers: 4,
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
