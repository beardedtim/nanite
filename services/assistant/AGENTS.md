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
Library: none (set SOREN_MCP_URL in services/assistant/.env to use Soren's library)
No migration applied.
Listening on http://127.0.0.1:8788
```

With a key, the first line names the configured model instead:
`Model: zai-org/GLM-5.3-Flash on Together AI`. With `SOREN_MCP_URL` set, the second names Soren's
MCP server, without any user name or password: `Library: Soren at http://localhost:8000/mcp`.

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
| `SOREN_MCP_URL`     | unset (no library); empty counts as unset; http(s) only |

With no key, the Model is a fake that needs no network: it echoes the User's Message word by word,
and for `search for <query>` it says `Searching for “<query>”.` and calls the `open_search` tool,
which the service turns into a `search:start` Feature Call. `search for <query> in <collection ID>`
names that Collection too, as `{ query, collections: [{ collection }] }`, when the word after the
last “in” is one of the Collection IDs `open_search` takes in that Reply; otherwise the whole text
is the query, so `search for faith in Christ` searches “faith in Christ”. For `think about <topic>`
it reasons word by word first, which the service streams as a Thinking Part, then says `I thought
about “<topic>”.` For `look up <query>`, when the Reply offers the library's `search_passages`, it
says `Looking up “<query>”.`, calls it with `{ query }`, and once the answer is in, cites the first
hit: `The library has this: [<where>](passage:<id>).` (or `The library has nothing on “<query>”.`);
with no library tools it says `I cannot look that up: the library cannot be reached now.` The key is
never printed or logged.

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
  arguments that are not JSON. The tools are `open_search` (`src/openSearch.ts`), then Soren's
  library tools when the service has a library (see below).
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
- `systemPrompt({ collections, library })` in `src/systemPrompt.ts` gives the fixed lines, then
  `## Collections`: each Collection's label, ID and description, and under it each Filter's label,
  key and kind, with a fixed choice's values; then `## The library` when the service has one.

A Reply makes at most 8 Model calls; after the 8th it ends `finished`, still sending what that call's
tools added.

## The library: Soren over MCP

With `SOREN_MCP_URL` set, `start()` builds `sorenLibrary({ url, log })` (`src/library/library.ts`)
and passes it to `createAssistant` as `library`; left out, the Assistant has no library. It is an
MCP client of Soren's MCP server, with `@modelcontextprotocol/sdk` over Streamable HTTP
(dependency-cruiser's `mcp-sdk-only-in-services` keeps the SDK in services). Recorded in ADR 0012;
the contract it reads is [`SOREN_MCP_CONTRACT.md`](../../.docs/SOREN_MCP_CONTRACT.md).

- **The tools and `instructions` are cached per process**, read at most every 5 minutes by one read
  that concurrent Replies share and that runs in the background (10-s limit). A good read replaces
  the last; a failed one, or one listing none of the contract's tools, keeps the last good one, and
  Soren is asked again 30 seconds later at the soonest. Each Reply calls `library.now(signal)`,
  which never rejects: with a good read in hand it answers at once, even while a refresh runs; with
  none yet it waits for the read at most 2 seconds (`firstReadWaitMs`), or until the Reply is
  stopped, in which case the Model is never called.
- **The Model is offered** `open_search`, then those of Soren's tools the contract names
  (`search_passages`, `read_passage`, `find_authors`, `describe_corpus`, the list in
  `src/library/sorenWire.ts`), with Soren's descriptions and `inputSchema`s as they are. Any other
  tool Soren lists is not offered.
- **The prompt** ends with `## The library`: Soren's `instructions` as they are (left out when Soren
  sends none), then nanite's rules: read a Passage before you quote it, cite every Passage as
  `[<where>](passage:<id>)` with IDs from your lookups only, and say so when the library has nothing.
  With no good read yet, the Reply has no library tools, and the section says the library cannot be
  reached now.
- **Each call** (`src/library/libraryTools.ts`) opens its own MCP session and has 10 seconds; the
  Reply's signal cancels it. A good answer, checked with the zod schemas in
  `src/library/sorenWire.ts`, reads to the Model as Soren sent it (its structured content as JSON,
  or else its text block), keys Soren added included; the labels use only the parsed fields. An `isError` answer reads as its `message`. Otherwise the Model
  reads `That call failed: Soren's answer could not be read.` (an answer the schemas cannot read),
  `That call failed: the library could not be reached.` or `That call failed: the library did not
answer in time.` Arguments that are not a JSON object never reach Soren. None of these fails the
  Reply.
- **Each call adds one Lookup**: a `lookup` chunk `{ type, label, ok, passages: [{ collectionId,
id, where }] }`, sent whole once the call returns, and stored with the Reply as a `lookup` Part
  (an envelope's `previous` may hold them too). The service writes the label:

  | Call              | `label`                                                          |
  | ----------------- | ---------------------------------------------------------------- |
  | `search_passages` | `Searched “grace” in Writings: 214 matches` (`1 match`)          |
  | `read_passage`    | `Read Confessions › Book I › Chapter 1`                          |
  | `find_authors`    | `Looked up authors named “augustin”`, or `Looked up authors`     |
  | `describe_corpus` | `Looked at what the library holds`                               |
  | a failure         | `Could not search the library`, with `ok: false` and no Passages |

  A search names its sources by Collection label (`in Writings and Bible translations`), a source
  key no Collection has by the key, and `in the library` when it named none. `passages` holds the
  hits or the Passage read, and is empty for the others.

- **A later Reply's Model reads a past Lookup** as one line, with its last 20 Passages at most:
  `(Looked up: <label>. Passages: <where> = <id>; …)`, or `(Looked up: <label>.)` with none.

## Slow tests

Before committing any change under `services/assistant/`, run `pnpm test:slow` with Docker running, in
addition to `pnpm code-check`, and save its output with the rest of your evidence. The tests start
their own database container (Testcontainers), so the dev database is not needed. They run at the HTTP
seam, `createAssistant(...).request(...)`, on a fresh database per test, with the fake Model, a
recording one from `test/support.ts`, or the Together model on the stand-in `fetch` in
`test/togetherStandIn.ts`, which answers like Together's stream and never reaches the network. No
test asserts on what the service logs.

The library tests run against the fake Soren MCP server in `test/sorenMcp.ts`, built with the MCP
SDK's own server from the contract: Soren's four tools and their schemas, its `instructions`, and its
answers to the contract's examples, kept beside it in `test/sorenMcpCorpus.ts` (`fakeSorenPassages`
names its Passages) and `test/sorenMcpAnswers.ts`. These three files are the only place the tests
learn Soren's MCP shape. `startFakeSoren({ port? })` listens on 127.0.0.1 (any free port by
default) and gives its `url`, the calls it received, `setDown`, `setAnswer` (to answer in its place)
and `stop`; `test/library.ts` points the service at it. `task assistant:fake-soren` runs it on its
own, on :8001, for trying the library by hand; `-- --drop <tool>.<field>` leaves that field out of
every answer of that tool, as a Soren that broke the contract would.

## Checking a real Soren

`task assistant:soren-check` (`src/sorenCheckMain.ts`, the check in `src/library/sorenCheck.ts`)
checks the Soren MCP server at `SOREN_MCP_URL` (from the environment or `.env`, or `-- --url <url>`)
against [the contract](../../.docs/SOREN_MCP_CONTRACT.md): its `instructions`, its four tools, and
one call of each with the contract's examples (`grace`, the first hit's ID, `augustin`, and
`describe_corpus`), each answer read with `src/library/sorenWire.ts`. Each call opens its own
session, as a Reply's do. It prints one `ok` or `FAIL` line per step, ends naming the steps that
do not match, and exits 0 only when Soren matches (the script exits 1 on a mismatch and 2 with no
URL; `task` reports any failure as 201). It only reads. `test/soren-check.test.ts` runs it against the fake.
