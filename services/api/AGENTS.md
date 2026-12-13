# The API service

## Starting and stopping

The process starts at `src/entry.ts` (`pnpm dev:api`, `pnpm start`), which runs the lifecycle in
`src/lifecycle.ts`:

1. **init**: reads the config and, when `OTEL_ENABLED` is true, loads `src/telemetry.ts`, before any
   app library is loaded. OpenTelemetry setup goes there.
2. **start**: imports `src/main.ts` and calls `start()`, which migrates, serves, and returns the
   running `{ server, database }`. Importing `main.ts` does nothing on its own.
3. **shutdown**: one handler, for SIGINT, SIGTERM, an uncaught exception or an unhandled rejection,
   stops the server and then the database.

The lifecycle owns the exit: 0 after a signal and a clean shutdown, 1 for everything else (a crash, a
failed start, a failed or slow shutdown, a second Ctrl-C a second or more after the first). Its
lines say which: `Stopping: received SIGTERM.` and `Stopped.` on stdout, failures on stderr.

`entry.ts` and `lifecycle.ts` import nothing statically except Node built-ins and the lifecycle
module, so telemetry can load first. Load anything else with `await import(...)`. `pnpm check:deps`
enforces this (`entry-loads-the-app-late`).

## Slow tests

Before committing any change under `services/api/`, run `pnpm test:slow` with Docker running, in
addition to `pnpm code-check`, and save its output with the rest of your evidence. The tests start
their own database container, so the dev database is not needed.

When a client adapter needs a route the API does not have, add the route in the same change. The
client adapters' contract test fails until both sides agree. A new route also needs an entry in
`packages/adapters/http/test/routeOwners.ts`, and a use in its owner's contract test (see
`packages/adapters/AGENTS.md`).
