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

## Soren

Search goes through the API to Soren, the separate theology service that holds the corpus and its
search ([ADR 0010](../../.docs/adr/0010-search-reaches-soren-through-the-api.md)). Soren lives in
its own repo and is not a nanite service. Two signed-in routes call it, in
`src/search/`:

- `GET /v0/search?q=…` (optional `type`, `author`, `era`, `tradition`, `cursor`) calls Soren's
  `GET /api/search` for one page of 10, with its facets. `q` is trimmed. `type` is `writings` or
  `bible`. An empty `type`, `author`, `era` or `tradition` is the same as not set. The `cursor` is
  the next page's offset, 1 to 6 digits.
- `GET /v0/passages/:id` calls Soren's `GET /api/passages/{id}`. An `:id` that is not 1 to 15
  digits answers `{"passage": null}` without calling Soren, as does Soren's 404.

The API finds Soren at `SOREN_URL` (default `http://127.0.0.1:9900`, where Soren's `task api`
listens; anything but a URL fails the config with `SOREN_URL must be a URL.`). Unlike
`ASSISTANT_URL`, its path is kept: the API appends Soren's paths to it, so
`https://example.org/soren` reaches `https://example.org/soren/api/search`. A trailing `/` makes no
difference.

The routes answer:

- 400 `{"error":"This is not a valid search."}` from `GET /v0/search` for a blank `q`, a `type`
  other than `writings` or `bible`, or a `cursor` that is empty, not digits, or 7 digits or more
  (none of these reach Soren), and for Soren's 422. On the passages route, Soren's 422 is a 502.
- 502 `{"error":"Search is unavailable."}` when Soren cannot be reached, answers any other status
  (other 2xx included), sends a body nanite cannot read, or does not answer within 10 seconds. At
  the time limit, the API cancels its request to Soren, as it does when the client goes away. It
  logs every 502's cause with the message `Search is unavailable`, unless the client went away
  first. The limit is not set by env; `createApi`'s `sorenTimeLimitMs`
  exists for tests.

Every other route works without Soren. [`SOREN_CONTRACT.md`](../../.docs/SOREN_CONTRACT.md) lists
each Soren parameter and field the routes use. Read it before you change `src/search/sorenWire.ts`
or `src/search/mapping.ts`, and update it when you do.

`task dev` does not start Soren. To search locally, start it from Soren's repo, migrated and
indexed. Soren's `task api` binds `0.0.0.0`, so it is visible on your LAN, and Soren has no
sign-in:

```sh
# in Soren's repo
task up                          # its Redis and ParadeDB
uv run soren catalogue migrate
uv run soren index
task api                         # Soren's API on :9900
```

Then `task api:search -- grace` searches through the running API as the test user and prints the
JSON. Add `API_URL=…` to reach another running API (default `http://localhost:8787`). The tests
never need Soren: they pass `createApi` a fake `soren` that answers in Soren's shape.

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
