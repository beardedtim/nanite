VERDICT: CHANGES REQUESTED

# Review 1: http-notes-contract

The code is sound. The one change needed is in `MANUAL_TEST_STEPS.md`: step 5's **Expect** does not match what the script prints. Deviation 4 is real, but an earlier node caused it, so it is a follow-up and does not block this node (see below).

## Check commands (run by the reviewer in the worktree, unpiped)

| Command | Exit | Notes |
| --- | --- | --- |
| `timeout 600 pnpm code-check` | 0 | No warnings and no infos. Adapters: `vitest run --project browser`, 7 files, 67 tests. |
| `DOCKER_HOST=unix:///nonexistent timeout 600 pnpm code-check` | 0 | It runs `tsc -p tsconfig.node.json`. No `\|contract\|` test runs. |
| `timeout 900 pnpm test:slow` | 0 | services/api: 23 passed. packages/adapters (contract): 15 passed. |

The known Chromium flake did not happen.

## Findings

### should-fix

1. **`MANUAL_TEST_STEPS.md:103-104` (step 5): the Expect is wrong.** It says "each line ends `-> rejected: fetch failed`". When I ran it against the closed port 5203, `save({ id: '' })` printed `-> rejected: Note "" cannot be saved:` / `✖ Too small: expected string to have >=1 characters` / `→ at id`. That is correct behaviour: `noteToStore` refuses the note before any request. The first line (`API: …; new ID: …`) does not end that way either. Someone running the step as written will see a mismatch and fail the step. The evidence for it, `manual-run.log:30-33`, also stops after 3 of the 9 result lines, so it does not show the step as claimed. The fix: say every request line ends `rejected: fetch failed`, except `save({ id: '' })`, which is refused with the shared `cannot be saved` message, which shows the refusal happens before any request. Then re-record the full output.

### nit

2. **`packages/adapters/http/httpNotesRepository.ts:73`: `encodeURIComponent` leaves `.` and `..` as dot segments.** URL parsing then collapses them: `/notes/.` becomes `/notes/`, and `/notes/..` becomes `/`. I probed this against the in-process API: `delete(".")` and `delete("..")` reject with `DELETE /notes/. failed with 404: No such route.`. The port says deleting an unknown ID is not an error, so this breaks the port. `get(".")` and `get("..")` resolve `undefined`, but only because the request hit "No such route.". Real IDs are UUIDv7, so the risk is low. It matters once `apps/web` passes IDs from a URL. The fix: also encode dots (`.replaceAll(".", "%2E")`). Hono decodes `%2E` in `param()`, and the API then answers "No such note." or 204.
3. **`httpNotesRepository.ts:105`: `get` resolves `undefined` on any 404, including `{"error":"No such route."}`.** A wrong `baseUrl`, or a dev proxy that does not strip `/api` (the `apps/web` follow-up), would make every `get` find nothing silently. `list` would reject loudly. The contract test cannot catch this, because the recording fetch throws on unmatched routes first. Either tell "No such note." apart from other 404s, or add a line to HANDOFF.md for the `apps/web` follow-up.
4. **`httpNotesRepository.ts:37`: a 2xx body that is not JSON** rejects with a raw `SyntaxError` from `response.json()`, not with the adapter's "sent what this app cannot read as notes" message. It still rejects, so this is only about the message.

### Deviation 4 (Node globals in the browser tsconfig): a follow-up, not a finding against this node

I settled the question that `red-tests.md` left open by probing two clean scratch worktrees. In each, I appended `export const probe: string | undefined = process.env["X"];` to a source file and ran `tsc -p tsconfig.json`:

| Checkout | `packages/adapters` | `packages/use-cases` |
| --- | --- | --- |
| `main` (before the plan) | exit 1, `TS2591: Cannot find name 'process'` | exit 1 |
| `feat/api-service` (before this node) | exit 0, `process` is typed | exit 0 |

- On `main`, the goal held. `services-layer` broke it (commit `92da353`). Adding `@types/node` to the workspace made pnpm resolve vite's optional `@types/node` peer: the lockfile now has `vite@8.4.2(@types/node@24.19.4)…` for every vitest user. Vite's `/// <reference types="node" />` then reaches every browser package that type-checks a file importing `vitest`. That is the whole repo, not just the adapters.
- This node's split (browser `tsconfig.json` with `types: []`, plus `tsconfig.node.json` for the contract test and its helpers) is the right shape for what it separates. `types: []` correctly stops the new `@types/node` devDependency from being auto-included. On its own it cannot meet the goal, because test files and `vitest.config.ts` share a program with the production code.
- A fix exists. I probed a source-only tsconfig: `types: []`, excluding `**/*.test.ts`, `shared/notesRepositorySuite.ts`, `vitest.config.ts` and `http/test`. It rejects `process` (exit 1, TS2591) and covers all production adapter files, `http/httpNotesRepository.ts` included.
- Recommendation: add it to the plan's Follow-up, repo-wide, not in this node. Every browser package gets a source-only `check:types` config, or the vite peer gets pinned without `@types/node`. Also correct `red-tests.md:30-34` and HANDOFF.md: the leak is not "most likely not new". It is new on this branch, from `services-layer`, and it did not exist on `main`.

## What I checked and found sound

- **Definition of done 3:** `test:slow` runs the shared `NotesRepository` suite through `httpNotesRepository` → `createApi` in-process → a fresh ParadeDB database per test. 15/15 pass.
- **Definition of done 4:** I reproduced both route breaks myself, in a scratch copy of the worktree:
  - Removing `DELETE /:id` gives `Error: the client uses a route the API does not offer: DELETE /notes/019b0a3e-7000-7a2b-8c3d-4e5f60718294`, and `… DELETE /notes/missing`. Two tests fail.
  - Adding `GET /:id/history` gives `AssertionError: expected [ 'GET /notes/:id/history' ] to strictly equal []`. Only the last test fails.
  - Extra probe, renaming `PUT` to `POST`: the run reports `PUT /notes/<id>` as not offered, and lists the unused routes.
- **Contract logic:**
  - `offeredRoutes` drops `ALL` entries and dedupes. With `app.use("*", …)` plus inline middleware on `GET /notes`, all 15 tests still pass.
  - `:param` matches one non-empty segment, compared on `pathname`. An `encodeURIComponent`'d `/` stays one segment (`a%2Fb`).
  - The "unused" test is defined last, Vitest runs a file's tests in definition order, and nothing sets `sequence.shuffle` or `concurrent`. Its comment says how `-t` filtering and earlier failures affect it.
  - The two extra adapter tests (deviation 1) record into the same `used` set.
- **`failingOnLog` (deviation 2):** throwing from `onTestFinished` does fail the test, as `red-7` shows. It is registered inside `create()`, which runs within each test, so it is scoped correctly.
- **Adapter:**
  - `save` runs `noteToStore` first, so an empty ID never reaches the network. I confirmed this live: `save({ id: '' })` is refused while the API is down.
  - A 400 rejects as ``Note "<id>" cannot be saved:\n<error>``. Any other status rejects as `<METHOD> <path> failed with <status>: <error or statusText>`.
  - `list` and `get` parse with `storedNoteSchema`.
  - `baseUrl` trailing slashes are stripped. The 500 test covers that.
- **Red tests:** I reproduced `red-tests.md` entries 3, 4 and 6, plus 1 and 2. Each failed as recorded and named the recorded test.
- **Definition of done 6:** all four plan breaks and the three extra ones are recorded, each with its diff, its output and a byte-identical restore.
- **Definition of done 7:** `git diff --stat main -- apps/web` prints nothing.
- **Definition of done 8:** `packages/adapters/AGENTS.md` matches "When to run the slow tests". It names `http/**`, the suite, `storedNote.ts`, and the use-cases port and `Note` with the reason. It also says the container is self-started, says to save the output as evidence, and says to add the route in the same change.
- **Deviations 3, 5, 6, 7 and 8 are acceptable:**
  - 3: `pnpm test` runs only `browser (chromium)`, so the no-Docker code-check stays green.
  - 5: there are no migrate tests here, so there is no `emptyDatabase`.
  - 6: no `process` is used in `http/test`, so `biome.jsonc` needs no change.
  - 7: manual steps 3–4 pass as written. I ran `PORT=5203 pnpm dev:api` on a fresh compose database and the output matched every Expect.
  - 8: the matcher behaves as the plan describes.
- **Manual steps 1, 2 and 7–12:** each matches the code and the logs.
- **Layers:**
  - The adapter imports only `@nanite/use-cases` types, `zod` and `../shared`.
  - `@nanite/service-api`, `postgres` and `testcontainers` appear only in the contract test and in `http/test/**`, as Biome exempts.
  - `tsconfig.json` excludes those Node files, and `tsconfig.node.json` checks them.
- **HANDOFF.md:** it covers `baseUrl` with a path and the proxy strip, the v4 IDs being refused, and one contract file per API. Add nit 3 there, and correct the deviation 4 text.

## Process note

The dev database was taken down with `down -v`. The container, volume and network are removed, port 5203 is free, and the scratch worktrees are deleted. When stopping the API, a broad `pkill -f "dev:api"` ended my own shell. I then stopped the two leftover `tsx` processes by PID. Both were this worktree's, and no other worktree's API was running.
