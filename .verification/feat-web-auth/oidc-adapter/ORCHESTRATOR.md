# Orchestrator acceptance: oidc-adapter

Run by the orchestrator in the worktree, 2026-12-11, after review 1 (APPROVE). Logs in `orchestrator/`.

| Step | Result | What I saw |
| ---- | ------ | ---------- |
| Setup | PASS | `pnpm install --frozen-lockfile` exit 0; `oidc-client-ts` 3.5.0 installed (`orchestrator/setup.log`) |
| 1. adapters tests | PASS | 11 files, 114 tests, `exit=0` (`orchestrator/step1.log`) |
| 2. lint plants | PASS | refused in use-cases (bare and subpath), apps, components, widgets, features; accepted in adapters source, test and contract test; react/hono still refused; nothing left behind; `all cases OK`, `exit=0` (`orchestrator/step2.log`) |
| 3. library probe | PASS | every line `OK` for (a)–(d), `all probes OK`, `exit=0` (`orchestrator/step3.log`) |
| 4. red-runs (optional) | not run | replaced by my own red test below |
| 5. code-check | PASS | exit 0, no diagnostics; adapters 114, use-cases 195, others at baseline (`orchestrator/code-check.log`) |

- **Red test (mine):** `sub: z.string().min(1)` → `z.string()` in `toSignedInUser.ts`: "refuses a
  profile whose sub is empty" FAILED. Restored; `cmp` identical (`orchestrator/red-orchestrator.log`).
- **Diff read:** catalog entry, `catalog:` dependency, lockfile (+oidc-client-ts, +jwt-decode), the
  adapter, the manager, `toSignedInUser`, the exports, the Enforcement bullet, and the `biome.jsonc`
  split (reviewer computed the effective restriction sets per path; nothing dropped).
- **Review nit** (no test pins `userStore`): the orchestrator added a comment in `oidcManager.ts`
  saying the setting is deliberate. Code-check above ran after that edit.
- **Findings acted on:** (b) confirms plan deviation 4; (c) led to the user's decision (plan
  deviation 7) and the new node `sign-in-abandoned`. The adapter itself needs no change for it: its
  `redirectToSignIn` passes through the library's promise, which resolves on `pageshow`.
