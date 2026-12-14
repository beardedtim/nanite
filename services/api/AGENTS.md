# The API service

## Starting and stopping

The process starts at `src/entry.ts` (`pnpm dev:api`, `pnpm start`), which runs the lifecycle in
`src/lifecycle.ts`:

1. **init**: reads the config and, when `OTEL_ENABLED` is true, loads `src/telemetry.ts`, before any
   app library is loaded. It registers OpenTelemetry's ESM hook, with
   `register("@opentelemetry/instrumentation/hook.mjs", import.meta.url)` from `node:module`, then
   starts the SDK with the auto-instrumentations (`node:http`, `pg` and the rest), exporting traces
   and metrics over OTLP/HTTP. The hook is registered there, not with `tsx --import`: under `tsx`
   and `tsx watch` it is live before `main.ts` loads, which is all instrumentation needs.
2. **start**: imports `src/main.ts` and calls `start()`, which migrates, serves, and returns the
   running `{ server, database }`. Importing `main.ts` does nothing on its own.
3. **shutdown**: one handler, for SIGINT, SIGTERM, an uncaught exception or an unhandled rejection,
   stops the server, then the database, then flushes telemetry (`shutdownTelemetry()`, when it was
   loaded), which is capped at 3 s.

The lifecycle owns the exit: 0 after a signal and a clean shutdown, 1 for everything else (a crash, a
failed start, a failed or slow shutdown, a second Ctrl-C a second or more after the first). Its
lines say which: `Stopping: received SIGTERM.` and `Stopped.` on stdout, failures on stderr.

`entry.ts` and `lifecycle.ts` import nothing statically except Node built-ins and the lifecycle
module, so telemetry can load first. Load anything else with `await import(...)`. `pnpm check:deps`
enforces this (`entry-loads-the-app-late`).

## The Assistant service

`POST /v0/conversations/:conversationId/replies` checks the sign-in, adds the User's ID and passes
the Reply request on to the Assistant service (`services/assistant`), then streams its NDJSON answer
back untouched ([ADR 0009](../../.docs/adr/0009-the-assistant-service-stores-each-conversation.md)).
The API finds the service at `ASSISTANT_URL` (default `http://127.0.0.1:8788`, where the service
listens). Only its origin is used: the API keeps the request's path, so a path in `ASSISTANT_URL` is
dropped.

That route needs the Assistant service running. `task dev` starts it with the API and the web app
(`task dev:assistant` on its own). When the service cannot be reached, the route answers 502
`{"error":"The Assistant is unavailable."}` and logs the cause; every other route works without it.
`task api:reply -- "hello there"` sends a Message through the running API as the test user and
prints the Reply's NDJSON.

## Telemetry

Telemetry is off unless `OTEL_ENABLED=true`. `task dev:otel` turns it on and sends to Alloy, which
forwards to Grafana at `http://localhost:3000` ([`lgtm/README.md`](../../lgtm/README.md), ADR 0007).
The exporters set no URL, so the SDK's default `http://localhost:4318` and the standard
`OTEL_EXPORTER_OTLP_*` and `OTEL_SERVICE_NAME` variables apply; the service name defaults to
`nanite-api`.

With Alloy down, the API stays silent (nothing on stdout or stderr from failed exports, unless
`OTEL_LOG_LEVEL` is set) and exits on time. `test/entry.test.ts` proves it: its
`OTEL_ENABLED=true` test runs the real SDK with no collector and expects an empty stderr.

`createApi` names each request's span by route (`GET /notes/:id`) through `@hono/otel`, with its
own `spanNameFactory` and `getRoute`: Hono 5 restores the route index after `next()`, so the
middleware's defaults would name every span `GET /*`. `test/span-names.test.ts` guards this.

## Slow tests

Before committing any change under `services/api/`, run `pnpm test:slow` with Docker running, in
addition to `pnpm code-check`, and save its output with the rest of your evidence. The tests start
their own database container, so the dev database is not needed.

When a client adapter needs a route the API does not have, add the route in the same change. The
client adapters' contract test fails until both sides agree. A new route also needs an entry in
`packages/adapters/http/test/routeOwners.ts`, and a use in its owner's contract test (see
`packages/adapters/AGENTS.md`).
