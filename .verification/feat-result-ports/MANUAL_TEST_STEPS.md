# Manual test steps: ports return a Result, and only bugs throw

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-result-ports/evidence.tar.xz -C .verification/feat-result-ports`.

What changed, for someone with no context:

- **Imports between packages** are checked by dependency-cruiser (`.dependency-cruiser.mjs`,
  `pnpm check:deps`, part of `pnpm code-check`), not Biome. Biome keeps no import rules.
- **`@nanite/lib`** exports `Result<T, E>`, `ok` and `err`.
- **Ports** (`NotesRepository`, `Identity`, `AssistantApi`) report expected failures as values: an
  `err` with a `kind`, or a final `failed` chunk for the Assistant's stream. A throw means a bug.
  `prepareMessage` returns a `Result` too.
- **`.biome/no-adapter-throw.grit`** fails lint on a `throw` in adapter code without a
  `biome-ignore` comment saying why it is a bug.
- What the User sees is unchanged. Sign-out with Keycloak unreachable still signs the User out
  with no message (plan G8).

Every step was run by the orchestrator on `feat/result-ports` at the final merge; the result and
evidence are in `final/` unless noted. Run from the repo root. `V=.verification/feat-result-ports`.

## Setup

```sh
pnpm install --frozen-lockfile
pnpm --filter @nanite/app-web exec playwright install chromium   # first run on a machine only
# Docker running (slow tests start their own Postgres).
# For step 9 only, Keycloak on :8180 with realm nanite (user alice/alice):
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8180/realms/nanite/.well-known/openid-configuration   # 200
# If not running: docker compose -f services/api/compose.yaml up -d --wait keycloak
# For steps 7–10, the app on port 5206, in its own process group:
setsid pnpm --filter @nanite/app-web exec vite --port 5206 --strictPort > /tmp/dev-5206.log 2>&1 < /dev/null & PID=$!
timeout 60 bash -c "until curl -s -o /dev/null http://localhost:5206/; do sleep 1; done"
# When done: kill -- -$PID ; curl http://localhost:5206/ must then fail.
```

## Steps

### Checks

1. `pnpm code-check; echo exit=$?`
   **Expect:** `exit=0`, no warnings. Lint `Checked 257 files`; `✔ no dependency violations found
   (230 modules, 738 dependencies cruised)`; tests lib 6, components 34, use-cases 245, adapters
   144, widgets 41, features 71, web 46 (baseline: no lib, use-cases 235, adapters 128).
   (log: `final/code-check.log`)
2. `pnpm test:slow; echo exit=$?`
   **Expect:** services/api 47 passed, packages/adapters 23 passed (baseline 20), `exit=0`.
   (log: `final/test-slow.log`)

### Import rules (dependency-cruiser alone)

3. `bash $V/a3-depcruise-rules/prove-all.sh; echo exit=$?`
   **Expect:** `probes passed=69 failed=0`, `exit=0`. Each probe adds a temporary import that
   breaks one rule, sees `check:deps` fail with that rule's name, and restores the tree (69
   `tree restored` lines). Takes about 4 minutes. (log: `final/prove-all.log`)
4. `bash $V/a4-drop-biome-imports/four-rules.sh; echo exit=$?`
   **Expect:** four cases (matrix, third-party, type-only, and `lib-not-to-other-packages` on the
   real `packages/lib/index.ts`): each names its rule in dependency-cruiser, and Biome reports
   neither `noRestrictedImports` nor the old type-only plugin. Ends `tree restored`, `exit=0`.
   (log: `final/four-rules.log`)

### The adapter throw lint

5. `bash $V/b7-adapter-throw-lint/prove-plugin.sh; echo exit=$?`
   **Expect:** 15 probes. An unmarked `throw` in `system/clock.ts` fails with a `plugin`
   diagnostic naming `lint/plugin/no-adapter-throw`; a `biome-ignore` suppresses it; removing a
   D5 comment fails; throws in tests and test support (`*.test.ts(x)`, `http/test/**`,
   `oidc/testManager.ts`, `notesRepositorySuite.ts`) and outside adapters give 0 diagnostics; probes
   13–15 show the gaps the docs name (`Promise.reject`, `biome-ignore-all`, plugin-wide ignore).
   Every probe restored; `exit=0`. (log: `final/prove-plugin.log`)
6. `git grep -n no-adapter-throw packages/adapters; git grep -n throwIfAborted packages/adapters`
   **Expect:** three suppressions (`seeded`, `parseSteps`, the empty-prefix check), each with a
   reason; no `throwIfAborted`.

### The ports, through the real app on http://localhost:5206

7. Chat: `/assistant`, a blank Message is not sent; `Hello from b3` gets a Reply.
   Scripted: `(cd apps/web && sed "s|^const dir = .*|const dir = \"$PWD/../../$V/final/j1\";|" ../../$V/b3-prepare-message/record.mjs | PORT=5206 node --input-type=module)`
   **Expect:** `blank: articles in the Conversation = 0`, Send disabled, draft kept;
   `sent: Assistant article = "AssistantHello from b3"`, draft cleared; `done`.
   (`final/j1/02-blank-refused.png`, `03-sent-and-replied.png`)
8. Notes with localStorage blocked, then unblocked:
   `(cd apps/web && EVIDENCE=$PWD/../../$V/final/j2 PORT=5206 node --input-type=module < ../../$V/b4-notes-result/blocked-storage.mjs)`
   **Expect:** blocked: a red alert "Could not load your notes.", New note opens nothing, no page
   error; unblocked: a new note shows "Saved", is in localStorage, and is listed after a reload;
   `page errors: []`, `ALL OK`. (`final/j2/01-blocked-could-not-load.png`,
   `04-unblocked-reloaded.png`)
9. Sign in, then sign out with Keycloak unreachable (requests to :8180 aborted in the browser;
   Keycloak keeps running):
   `(cd apps/web && sed "s|^const dir = .*|const dir = \"$PWD/../../$V/final/j3\";|" ../../$V/b5-identity-result/record.mjs | node --input-type=module)`
   **Expect:** four `OK` lines: signed out → signed in as alice → reload with Keycloak down keeps
   alice → Sign out leaves `/notes` showing Sign in, no alert, stored session cleared;
   `all steps OK`. (`final/j3/04-signed-out-keycloak-down.png`)
10. Reply, then Stop mid-Reply:
    `(cd apps/web && OUT_DIR=$PWD/../../$V/final/j4 PORT=5206 node --input-type=module < ../../$V/b6-assistant-result/record.mjs)`
    **Expect:** `reply: Assistant article = "AssistantHello from b6"`; `stop: shows Stopped =
    true`, `has the last word = false`, `any alert … = 0`; `done`. (`final/j4/03-stopped.png`)

### The ports, without UI

11. `(cd packages/use-cases && node --input-type=module < ../../$V/b5-identity-result/drive.mjs)`
    **Expect:** sign-out with the provider failing: `signedOut`, `signOutIncomplete`; with
    `endSession` throwing (a bug): `signedOut`, `sessionFailed`; `all scenarios OK`.
    (log: `final/identity-drive.log`)
12. `(cd packages/adapters && node ../../$V/b6-assistant-result/drive-scripted-assistant.mts)`
    **Expect:** a `fail` step yields `{"type":"failed","error":{"kind":"unavailable",…}}` and the
    stream ends without rejecting; aborts mid-stream, during a hang and during a wait all end
    without rejecting and send nothing more; an invalid script rejects. (log:
    `final/scripted-assistant-drive.log`)

### The contract test still names a missing route

13. Delete the `routes.delete("/:id", …)` block in `services/api/src/notes/routes.ts`, run
    `(cd packages/adapters && pnpm test:slow)`, then `git checkout services/api/src/notes/routes.ts`.
    **Expect:** `2 failed | 21 passed (23)`, each with `Error: the client uses a route the API does
    not offer: DELETE /notes/…`; `git status services` clean afterwards. (Run by the orchestrator
    in node b4's worktree: `b4-notes-result/ORCHESTRATOR.md`.)

## Not covered

- A failed Reply in the running app: the echo Assistant never fails. Covered by
  `talking-to-the-assistant.test.tsx` and step 12.
- The HTTP notes adapter in the running app (the app uses localStorage): covered by the contract
  test (steps 2, 13).
- A real `QuotaExceededError`, and blocking site data through browser settings: step 8 blocks
  localStorage with an init script; a full quota takes the same path.
- A real Keycloak refusing a code: `ErrorResponse` → `rejected` is tested with a constructed error.
- What the lint can't see (`Promise.reject`, `throwIfAborted`, an unwrapped callee that throws,
  `biome-ignore-all`): documented in ARCHITECTURE.md Enforcement; review catches those.
- A relative import into another package's `index.ts` passes every check (plan follow-up).
