# The Assistant service

It stores each User's Conversations with the Assistant in its own Postgres, and answers
`POST /v0/replies`: one Reply request in, the Reply's chunks out as NDJSON. Only the API calls it; the
API checks the sign-in and sends the User's ID in the envelope, which this service trusts. That is why
it listens on `127.0.0.1` only, and refuses any body that is not JSON (415).

## Starting and stopping

`task dev` starts it with its database, the API and the web app. To start it on its own, start its
database, then the service (`127.0.0.1:8788`, reloading on change):

```sh
task services:up        # the API's database and Keycloak, and this service's database (:9998)
task dev:assistant      # runs `pnpm dev:assistant`
```

`task assistant:logs` follows its database's logs, and `task api:reply -- "hello there"` sends a
Message through the running API and prints the Reply's NDJSON.

`src/entry.ts` runs `start()` in `src/main.ts` under the lifecycle in `src/lifecycle.ts`, a copy of
the API's (see `services/api/AGENTS.md`; keep the two alike). `start()` reads the config, prints the
Model line, applies pending migrations from `migrations/` and serves:

```
Model: a fake that echoes (set TOGETHER_API_KEY in services/assistant/.env to use Together AI)
No migration applied.
Listening on http://127.0.0.1:8788
```

With a key, the first line names the configured model instead:
`Model: zai-org/GLM-5.3-Flash on Together AI`.

SIGINT or SIGTERM stops the server, then the database pool, and exits 0 (`Stopping: received
SIGTERM.`, `Stopped.`).

## `.env` and the key

At start the service reads `services/assistant/.env`, if it exists (found from the source file, not
the working directory). A variable already set in the environment wins over the file. Copy
`.env.example` to start one; git ignores `.env`.

| Variable            | Default                                                 |
| ------------------- | ------------------------------------------------------- |
| `PORT`              | `8788`                                                  |
| `DATABASE_URL`      | `postgres://postgres:postgres@localhost:9998/assistant` |
| `TOGETHER_API_KEY`  | unset; empty counts as unset                            |
| `TOGETHER_BASE_URL` | `https://api.together.ai/v1`                            |
| `ASSISTANT_MODEL`   | `zai-org/GLM-5.3-Flash`                                 |

With no key, the Model is a fake that needs no network: it echoes the User's Message word by word,
and for `search for <query>` it says `Searching for “<query>”.` and calls the `open_search` tool,
which the service turns into a `search:start` Feature Call. `search for <query> in <collection ID>`
names that Collection too, as `{ query, collections: [{ collection }] }`, when the word after the
last “in” is one of the Collection IDs `open_search` takes in that Reply; otherwise the whole text
is the query, so `search for faith in Christ` searches “faith in Christ”. For `think about <topic>`
it reasons word by word first, which the service streams as a Thinking Part, then says `I thought
about “<topic>”.` The key is never printed or logged.

With a key, `chooseModel()` in `src/main.ts` picks the Together model
(`src/model/togetherModel.ts`). It calls `TOGETHER_BASE_URL`'s chat completions with the `openai`
package (dependency-cruiser's `openai-only-in-services` keeps that package in services), streaming,
with the Reply's tools, and **never retries** (`maxRetries: 0`): a failed call fails the Reply at
once, and the User can send again. It streams the model's reasoning (`reasoning`, or `reasoning_content`) as Thinking
Parts and `content` as text Parts, a new Part each time it turns from one to the other, joins
tool-call fragments into whole calls, and ignores any other field. The Model never reads its own
earlier Thinking back. A failed call ends the Reply
`failed` with one of these details, and the service logs the cause with the key taken out:

| Together AI answers | `detail`                                 |
| ------------------- | ---------------------------------------- |
| 401                 | `Together AI refused the API key.`       |
| 429                 | `Together AI is rate-limiting this key.` |
| another non-2xx     | `Together AI answered <status>.`         |
| nothing (network)   | `Together AI could not be reached.`      |

`--dotenv <path>` reads another file instead of `services/assistant/.env`
(`pnpm --filter @nanite/service-assistant start --dotenv <path>`). The tests use it, so they never
read or write the real `.env`, which may hold your key.

## Collections, `open_search` and the system prompt

The API sends the Manifest's Collections in each Reply request's envelope (`collections`: `id`,
`label`, `description`, `filters` of kind `choice` with optional fixed `options`, `range` with
optional `min`/`max`, or `text`). `src/collections.ts` writes their shapes out (a service imports
no `@nanite/*` package) and reads them as the web app reads the Manifest: a Filter of a kind it does
not know, or one it cannot read, is dropped on its own, as is a Collection it cannot read; a
repeated ID keeps its first. An envelope with no `collections` (an older API) reads as none.

Each Reply builds its tools and prompt from them (`src/replies/routes.ts`):

- `replyTools({ collections })` in `src/tools.ts` gives the tools the Model is offered, each a
  `ReplyTool` (`src/replyTool.ts`): what the Model is offered (`offer`), and `run(args, signal)`,
  which gives the result the Model reads and the chunks the call adds to the Reply. The loop
  (`src/loop.ts`) runs a call with the tool it names, and refuses a call to any other name or with
  arguments that are not JSON. Today there is one tool, `open_search` (`src/openSearch.ts`).
- `open_search` takes `{ query, collections?: [{ collection, filters?: { <key>: value } }] }`. Its
  JSON Schema lists the Collection IDs as an enum, and, per Collection, its Filters by key, each
  fixed choice's values as an enum; a choice or text value is a string, and a range
  `{ from?, to? }`. With no Collections it takes only `query`. A call is checked against the
  Collections: an unknown Collection, Filter key or fixed-choice value, a value of the wrong shape,
  a Collection named twice, or a Collection named when there are none is refused with what was wrong
  and what is allowed (`` `era` has no value `medieval`; it has `ante-nicene`, `nicene`. ``). A good
  call gives `search:start { query, collections }`, each
  `{ collectionId, filters: { <key>: { kind, … } } }` in the web app's `CollectionSearch` shape;
  `collections` is left out when the Model named none. A Feature Call's `args` are any JSON object.
- `systemPrompt({ collections })` in `src/systemPrompt.ts` gives the fixed lines, then
  `## Collections`: each Collection's label, ID and description, and under it each Filter's label,
  key and kind, with a fixed choice's values.

## Slow tests

Before committing any change under `services/assistant/`, run `pnpm test:slow` with Docker running, in
addition to `pnpm code-check`, and save its output with the rest of your evidence. The tests start
their own database container (Testcontainers), so the dev database is not needed. They run at the HTTP
seam, `createAssistant(...).request(...)`, on a fresh database per test, with the fake Model, a
recording one from `test/support.ts`, or the Together model on the stand-in `fetch` in
`test/togetherStandIn.ts`, which answers like Together's stream and never reaches the network. No
test asserts on what the service logs.
