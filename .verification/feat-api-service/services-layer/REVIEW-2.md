VERDICT: APPROVE

# Review 2: services-layer

All four round-1 findings are resolved, and the Definition of done items I checked hold. One new nit
is left, and it does not block.

## Check commands (run by the reviewer, unpiped, in the worktree)

| Command | Exit | Notes |
| --- | --- | --- |
| `DOCKER_HOST=unix:///nonexistent timeout 600 pnpm code-check` | **0** | Biome "Checked 179 files", no diagnostics. use-cases 133, components 34, adapters 65, widgets 39, features 60, apps/web 33: all pass, the same as the baseline. |
| `timeout 900 pnpm test:slow` (Docker running) | **0** | `services/api`: 4 tests passed. |
| `DOCKER_HOST=unix:///nonexistent pnpm test:slow` | **1**, after 0.64 s | `Error: pnpm test:slow needs Docker running (the slow tests use a real ParadeDB database).` No Testcontainers trace, no `Caused by`, 39 lines in all (down from about 75). |

Afterwards no Testcontainers or Ryuk container was left. `docker ps -a` lists only containers that
were there before.

## Round-1 findings

### should-fix 1 (the working-directory test missed the plan's break): resolved

`services/api/test/migrate.test.ts` now changes directory, then calls `vi.resetModules()` and
imports `../src/migrate` again. I reproduced the result in a scratch copy:

| Code under test | Result |
| --- | --- |
| Clean | green |
| **The plan's break**, `join(process.cwd(), "migrations")` | red: `ENOENT: no such file or directory, scandir '/tmp/migrations'` |
| The relative-path break, `"./migrations"` | red: `ENOENT … scandir './migrations'` |

The file was restored and `cmp` showed it identical. The full slow suite in the scratch copy passed
(4 tests).

The evidence is updated to match:

- `red-tests.md` records both breaks, with the logs `red-3-…-plan-break.log` and
  `red-3-…-relative-path.log`.
- The deviation is gone from `SUMMARY.md`.

Definition of done item 6 now holds.

### nit 1 (a comment on the wrong constant): resolved

In `services/api/test/api.test.ts` the comment now sits above `neverUsed`.

### nit 2 (Testcontainers missing from the services MAY list): resolved

`.docs/ARCHITECTURE.md:370-372` now says Testcontainers is the exception: only a service's tests may
import it. It leaves one small mismatch (new nit 1 below).

### nit 3 (a long no-Docker failure): resolved

`globalSetup.ts` now throws the message without `{ cause }`, with
`// biome-ignore lint/style/useErrorCause: the docker info output would bury the one fact that matters.`

I judge the suppression **acceptable**:

- It covers one line and states its reason.
- It serves Definition of done item 2, which asks for a plain message instead of a stack trace.
- `docker info` honours `DOCKER_HOST`, so a person can run it to see the reason.

The trade-off is that a missing `docker` CLI and a permission-denied socket now print the same
"needs Docker running" message. That is minor. If it ever matters, the stderr's first line could go
into the message instead of `cause`.

## New findings

### nit 1: the doc's Testcontainers path is broader than the Biome rule

- **Where:** `.docs/ARCHITECTURE.md:371-372`.
- **Defect:** the doc allows Testcontainers in `services/<name>/test/**`. Biome exempts only
  `services/api/test/**` and `services/api/vitest.config.ts`, and Enforcement at line 440 says so.
- **Failure scenario:** a second service's `test/globalSetup.ts` follows the doc, and lint rejects it
  with "Testcontainers is for a service's slow tests, under test/".
- **Fix, either of:**
  - widen the Biome includes to `services/*/test/**` and `services/*/vitest.config.ts`;
  - or say `services/api/test/**` in the doc until a second service exists.

## The flaky run the implementer reported

In `code-check-no-docker-flaky-iframe.log`, Vitest's Chromium iframe for
`packages/features/chat/chat.test.tsx` did not become ready within 60 s.

This node does not touch `packages/features`, and nothing it changes runs in that package's browser
tests. Two runs passed: the implementer's rerun and my run above, with features 60/60. I read it as
machine load, not a finding against this node.

## Still sound since round 1

- The planted `@nanite/lib` import still gives `lint/style/noRestrictedImports` with "a service is
  standalone…". I re-planted it in a scratch copy and saw the same diagnostic.
- The Biome override matrix is unchanged since my round-1 probe.
- The docs, the database helpers, the node's scope and `HANDOFF.md` are as I found them in round 1.

The scratch copy was deleted. The only file I added to the worktree is this review.
