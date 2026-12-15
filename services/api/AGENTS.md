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
The envelope also carries `collections`: the Manifest's Collections, exactly as `GET /v0/manifest`
lists them and from the same cache (see Soren below), so the Assistant knows what Search can open.
Like the Manifest, the route waits on Soren for at most 2 seconds and then sends what it has, which
is `[]` until Soren has been read once; Soren being down never fails a Reply.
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
its own repo and is not a nanite service. The code is in `src/search/`.

Each of Soren's sources (`GET /api/sources`) is a **Collection**: `GET /v0/manifest` lists them,
and so does each Reply request's envelope,
with their Filters, in Soren's words (`src/search/collections.ts`). The API keeps the list in
memory for 5 minutes; a failed read keeps the last good list and is retried after 30 seconds at the
soonest. Until Soren has been read once, the Manifest lists no Collections (it never fails for
Soren, and waits for it at most 2 seconds), and the search routes answer 502. `createApi`'s `now`
sets the cache's clock for tests.

Two signed-in routes call Soren:

- `POST /v0/search` with a JSON body
  `{ query, collections: [{ collectionId, filters: { [key]: value } }], cursor? }`, each value with
  its `kind` (`{kind:"choice",value}`, `{kind:"range",from,to}`, `{kind:"text",value}`), calls
  Soren's `POST /api/search` for one page of 10 across the Collections, with each one's options. It
  answers `{ passages, total, next, options }`; each Passage has `ref: { collectionId, id }`,
  `title`, `summary` and `details`.
- `GET /v0/collections/:collectionId/passages/:id` calls Soren's `GET /api/passages/{id}`. An `:id`
  that is not a UUID, or a Collection the list does not have, answers `{"passage": null}` without
  calling it, as does Soren's 404.

The API finds Soren at `SOREN_URL` (default `http://127.0.0.1:9900`, where Soren's `task api`
listens; anything but a URL fails the config with `SOREN_URL must be a URL.`). Unlike
`ASSISTANT_URL`, its path is kept: the API appends Soren's paths to it, so
`https://example.org/soren` reaches `https://example.org/soren/api/search`. A trailing `/` makes no
difference.

The routes answer:

- 400 `{"error": …}` from `POST /v0/search` for a body it cannot read (a blank query, no
  Collections, a malformed value or range), a Collection there is none of or one named twice, a
  Filter key the Collection does not offer, a value of another kind than its Filter's, and a cursor
  the API did not pass on, each in the API's own words; most never reach Soren. Soren's 422s with
  `empty_query`, `unknown_source`, `unknown_filter`, `invalid_value` or `invalid_cursor` are 400s too.
- 502 `{"error":"Search is unavailable."}` when Soren cannot be reached, has never listed its
  sources, answers any other status (another 422 code, a 503 with FastAPI's `{"detail"}`, other
  2xx), sends a body nanite cannot read, or does not answer within 10 seconds. At the time limit,
  the API cancels its request to Soren, as it does when the client goes away. It logs every 502's
  cause with the message `Search is unavailable`, unless the client went away first. The limit is
  not set by env; `createApi`'s `sorenTimeLimitMs` exists for tests.

Every other route works without Soren; the replies route sends no Collections without it.
[`SOREN_CONTRACT.md`](../../.docs/SOREN_CONTRACT.md) lists each Soren parameter and field the
routes use. Read it before you change `src/search/sorenWire.ts` or `src/search/mapping.ts`, and
update it when you do.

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
never need Soren: they pass `createApi` the fake Soren in `test/soren.ts`, which answers its three
routes in Soren's shape and refuses a search as Soren would.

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
