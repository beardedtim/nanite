# Manual test steps: the services layer and the API service's skeleton

This node adds no route a person can call yet (the notes routes come in `notes-routes`), so every
step is a command. Run them from the root of the checkout holding this node's commit, with Docker
running. No dev server is needed.

## Setup

```sh
pnpm install
docker image inspect paradedb/paradedb:0.28.0-pg18 > /dev/null || docker pull paradedb/paradedb:0.28.0-pg18
```

## Steps

1. `timeout 900 pnpm test:slow; echo exit=$?`
   **Expect:** `services/api test:slow:       Tests  4 passed (4)`, then `exit=0`. The run starts its
   own ParadeDB container, which is gone a few seconds after the run ends (`docker ps` no longer lists
   a container from that run). (log: `test-slow.log`)
2. `DOCKER_HOST=unix:///nonexistent timeout 120 pnpm test:slow; echo exit=$?`
   **Expect:** within a few seconds, `Error: pnpm test:slow needs Docker running (the slow tests use a
   real ParadeDB database).`, no Testcontainers stack trace, and `exit=1`.
   (log: `test-slow-no-docker.log`)
3. `node -p "Object.keys(require('./services/api/package.json').scripts).join(' ')"`
   **Expect:** `check:types test:slow`. There is no `test` script, so `pnpm test` (and `code-check`)
   never runs the service's tests and needs no Docker.
4. Plant a forbidden import, lint, and remove it:

   ```sh
   printf 'import { cn } from "@nanite/lib";\nexport const planted = cn;\n' > services/api/src/planted.ts
   pnpm check:lint 2>&1 | grep -E "noRestrictedImports|a service is standalone"
   rm services/api/src/planted.ts
   ```

   **Expect:** a line `services/api/src/planted.ts:1:20 lint/style/noRestrictedImports …` and the
   message `× a service is standalone: it imports no @nanite/* package, not even lib. Copy what it
   needs.` (log: `red-5-lint-standalone.log`)
5. `bash .verification/feat-api-service/services-layer/plants.sh && grep -E "^(services|packages|apps)/" .verification/feat-api-service/services-layer/lint-plants.log`
   **Expect:** exactly 7 lines, for `planted.ts`, `planted2.ts` and `planted4.ts` under
   `services/api`, `planted5.ts` in `packages/adapters/storage`, `planted8.contract.test.ts` in
   `packages/adapters/http`, `planted9.ts` in `apps/web/src` and `planted10.ts` in
   `packages/components`. `planted3.ts`, `planted6.contract.test.ts` and `planted7.ts` are not listed
   (allowed). `git status --short` afterwards shows no `planted` file.
6. `DOCKER_HOST=unix:///nonexistent timeout 600 pnpm code-check; echo exit=$?`
   **Expect:** `exit=0` and no Biome diagnostics. (log: `code-check-no-docker.log`)
7. Open `.docs/adr/0002-services-are-a-layer-beside-apps.md`, `.docs/ARCHITECTURE.md` (the import
   matrix, the layout, `### services — services/<name>`, Enforcement), `.docs/TESTING.md` ("Services
   and contract tests", Tooling), `.docs/CODING_WORKFLOW.md` and `services/api/AGENTS.md`.
   **Expect:** each says a service is standalone, and that changes to a service or its client adapters
   need `pnpm test:slow` with Docker running.

## Not covered

- `onError` (500 with `{ "error": "Something went wrong." }` and a `log` call) is built but has no
  test in this node: no route can fail yet. `notes-routes` adds the failure test.
- The adapters' contract-test exemption is checked only with planted files (step 5); the real
  contract test arrives in `http-notes-contract`.
