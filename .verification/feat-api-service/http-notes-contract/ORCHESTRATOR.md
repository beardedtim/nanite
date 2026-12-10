# Orchestrator verification: `http-notes-contract`

Reviews: `REVIEW-1.md` (CHANGES REQUESTED: step 5's Expect was wrong; nits on dot IDs, any-404,
non-JSON 2xx; deviation 4 traced to `services-layer`), `REVIEW-2.md` (APPROVE). Dot IDs were fixed
by answering `.`/`..` without a request (`%2E` collapses too: `probe-dot-segments.log`). The any-404
behaviour and the Node-globals leak are in the plan's follow-ups.

**`SUMMARY.md` is missing.** The harness refused the implementer's write twice ("Subagents should
return findings as text"). The orchestrator did not write it on the implementer's behalf; its
content is in the implementer's reports in the session, and the gap is in the final report.

## Manual steps (run by the orchestrator, exactly as written, port 5203; `orchestrator/`)

1. Contract project, verbose — **PASS**. `exit=0`, `Tests  20 passed (20)`: the 12 suite tests, the
   2 API-answer tests, 4 dot-ID tests, the non-JSON test, and last "offers no route that no client
   adapter uses". (`orchestrator/step1.log`)
2. Browser project — **PASS**. `exit=0`; 24 `in-memory`/`localStorage (NotesRepository)` lines, all
   `|browser (chromium)|` and ticked; `Tests  67 passed (67)`. (`orchestrator/step2.log`)
3. compose up, `PORT=5203 pnpm dev:api` — **PASS**. `Healthy`; `Applied migrations: 0001_notes.sql.`;
   `Listening on http://localhost:5203`.
4. `drive-adapter.mts` — **PASS**. Every line as expected, `exit=0`.
5. API stopped, script again — **PASS**. Every line `rejected: fetch failed` except
   `save({ id: '' })`, refused with `✖ Too small: expected string to have >=1 characters`.
6. `down -v` — **PASS**. Container, volume and network removed.
7. DELETE route removed — **PASS**. `red-1-delete-route-removed exit 1 restored identical`;
   `Error: the client uses a route the API does not offer: DELETE /notes/019b0a3e-7000-7a2b-8c3d-4e5f60718294`;
   `git diff --stat -- services/api` empty.
8. Unused history route — **PASS**. `exit 1 restored identical`;
   `AssertionError: expected [ 'GET /notes/:id/history' ] to strictly equal []`; diff empty.
9. `pnpm test:slow` — **PASS**. services/api 23, adapters 20, `exit=0`.
10. No-Docker `test:slow` — **PASS**. 1 s, `exit=1`, the Docker message, no Testcontainers line.
11. No-Docker `code-check` — **PASS**. `exit=0`; `tsconfig.node.json` checked; no `|contract|` run.
12. `git diff --stat main -- apps/web` — **PASS**. No output.

Logs: `orchestrator/manual-steps-1-6-12.log`, `manual-steps-7-8.log`, `step9-test-slow.log`,
`step10-no-docker.log`, `step11-code-check-no-docker.log`, `dev-api.log`.

## Diff

Read against `feat/api-service`: the adapter, the contract test and its helpers, the suite (async
`create`, `noteA`/`noteB`), the two Vitest projects, the two tsconfigs, scripts and devDependencies,
`AGENTS.md`, the export, and the lockfile. `services/api`, `apps/web` and `biome.jsonc` unchanged.
Gap noted: no test would catch dropping `encodeURIComponent` (every suite ID is a UUID or a plain
word).

## Own break

`list` resolves `[]` on a non-OK response instead of rejecting. "rejects with the status and the
API's error when the API fails" failed: `promise resolved "[]" instead of rejecting` (1 failed, 19
passed). `orchestrator/red-orchestrator.log`. Restored; `cmp` byte-identical.

## Check commands

`timeout 600 pnpm code-check`: exit 0 (`orchestrator-code-check.log`). `test:slow`: step 9.
