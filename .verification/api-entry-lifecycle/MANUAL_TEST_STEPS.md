# Manual test steps: the API starts from `entry.ts` and shuts down cleanly on signals and crashes

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/api-entry-lifecycle/evidence.tar.xz -C .verification/api-entry-lifecycle`.

## Setup

From the repo root, with Docker running:

```sh
pnpm install
task services:up        # Postgres on :9999 and Keycloak on :8180
```

Port 8787 must be free (no other `task dev:api` running).

## Steps

1. `pnpm --filter @nanite/service-api test:slow`
   **Expect:** exit 0; `Test Files  8 passed (8)` and `Tests  75 passed (75)`. This includes the
   lifecycle tests (`test/lifecycle.test.ts`, `test/lifecycle-start-up.test.ts`: one case per row
   of the plan's behaviour table) and the entry tests (`test/entry.test.ts`). (evidence: `test-slow.log`)

2. `cd services/api && PORT=8799 pnpm start`, then in a second terminal
   `curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8799/notes`, then Ctrl-C in the first.
   **Expect:** the first terminal prints `No migration applied.`, `Listening on http://localhost:8799`;
   curl prints `200`; after Ctrl-C it prints `Stopping: received SIGINT.` and `Stopped.`, then
   pnpm's own `ELIFECYCLE  Command failed.` (pnpm reports any Ctrl-C as a failure; the app's own
   exit code, 0, is checked by the entry test in step 1). (`pnpm start` runs `tsx src/entry.ts`.)

3. `cd services/api && OTEL_ENABLED=maybe pnpm start; echo "exit=$?"`
   **Expect:** stderr starts `Failed to start: Error: The environment is not a valid config:` and
   contains `✖ OTEL_ENABLED must be true or false.`, followed by the error's stack and its zod
   cause; then `ELIFECYCLE  Command failed with exit code 1.` and `exit=1`.

4. `.verification/api-entry-lifecycle/import-guard.sh`
   **Expect:** with `import "./main";` added to `entry.ts`, `pnpm check:deps` prints
   `error entry-loads-the-app-late: services/api/src/entry.ts → services/api/src/main.ts` and
   `exit=1`; then `entry.ts restored, byte-identical`, `✔ no dependency violations found` and
   `exit=0`. `git status` shows `entry.ts` unchanged. (evidence: `import-guard.log`)

5. `.verification/api-entry-lifecycle/dev-api.sh` (runs `task dev:api` in a recorded terminal, saves
   `services/api/src/main.ts`, then presses Ctrl-C)
   **Expect:** numbered lines `1. listening: GET /notes -> 200`, `3. restarted: 'Listening on
   http://localhost:8787' printed 2 times`, `5. port 8787 closed`. The terminal shows, in order:
   `Listening on http://localhost:8787`, `[tsx] change in ./src/main.ts Restarting...`,
   `Stopping: received SIGTERM.`, `Stopped.`, `Listening on http://localhost:8787` again (no
   `EADDRINUSE`), then after Ctrl-C `Stopping: received SIGINT.` and `Stopped.`, with no
   `Received SIGINT while stopping`. The trailing `ELIFECYCLE  Command failed.` and
   `task: Failed to run task "dev:api": exit status 130` are expected. The script records to a
   temporary file, so the tree stays clean. (evidence: `dev-api.log`, and the committed recording,
   made with `SAVE_CAST=1`: `asciinema play .verification/api-entry-lifecycle/dev-api.cast`)

6. By hand, the same as step 5 in your own terminal: `task dev:api`, save any file under
   `services/api/src/`, then press Ctrl-C once.
   **Expect:** as in step 5.

7. `pnpm code-check`
   **Expect:** exit 0, no warnings. (evidence: `check.log`)

## Not covered

- No OpenTelemetry is set up: `telemetry.ts` is empty by design, so with `OTEL_ENABLED=true` there is
  nothing visible beyond the API still serving.
- A real crash of the API while serving (uncaught exception, unhandled rejection) is covered by the
  lifecycle tests' stand-in app, not by crashing the real API.
- A second Ctrl-C a second or more after the first, under `task dev:api` (the lifecycle tests cover
  it under `node --import tsx`; `tsx watch` itself SIGKILLs a child that takes over 5 s to stop).
