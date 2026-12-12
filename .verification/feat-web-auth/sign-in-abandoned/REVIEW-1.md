# Review 1: sign-in-abandoned

VERDICT: APPROVE

Reviewed `git diff HEAD` (8 tracked files) plus the untracked evidence folder, against the DAG row,
plan deviation 7, and the identity-domain and oidc-adapter hand-off notes (especially (c)).

## Findings

### nit 1: `comeBack()` misses a redirect that has not reached `away` yet

`packages/adapters/memory/inMemoryIdentity.ts:118-126`: `redirectToSignIn` pushes to `redirects`
synchronously, but joins `away` only after `await arrive(...)`, at least one microtask later. A
`comeBack()` made in that gap resolves nothing, and the redirect then stays pending for good.
Probed on a scratch copy:

```
microtasks before comeBack=0: redirects=["/notes"] -> pending
microtasks before comeBack=1: redirects=["/notes"] -> settled
release(); comeBack() back to back -> pending
```

**Failure scenario:** a test holds the redirect, then calls `identity.release("redirectToSignIn");
identity.comeBack();` back to back. The HANDOFF says "after `release` it leaves and waits for
`comeBack()`", which invites that order. The redirect never settles, and the `signIn` task blocks
the serial queue for the rest of the test.

In `renderApp` tests the gap cannot be hit by "click, then wait for Signing in… or for `redirects`",
because every wait crosses a macrotask. That is why this is only a nit.

**Fix (either one):** join `away` synchronously when the call is neither held nor failing (and, for
a held call, at `release`). Or add one line to the doc comment and the HANDOFF: "`comeBack()` only
brings back redirects that have already left: after `release`, let a tick pass first."

### nit 2: the HANDOFF does not say that oidc-adapter's answer (c) is superseded

`HANDOFF.md:3` says "These notes update identity-domain's 'For `web-wiring`' notes". But the plan's
oidc-adapter hand-off (c) still says that after Back with a bfcache restore, "`signIn` ends **with
no further event**. The state stays `redirecting`, so the header shows the disabled 'Signing in…'".
That is now wrong. Plan deviation 7 says so, so `web-wiring` can piece it together. One line here
would make it explicit: "this also replaces the second bullet of oidc-adapter's answer (c): Back
now shows **Sign in**."

### nit 3: the manual setup installs Chromium, which no step uses

`MANUAL_TEST_STEPS.md:11`: the `playwright install chromium` setup line is not needed by any step.
It is harmless.

## What I checked and found sound

- **Reducer rule against every status.** `signInAbandoned` returns `signedOutState` only from
  `redirecting`. Every other status (`checking`, `signedOut`, `completing`, `signedIn`, `failed`)
  gets back the same object (`toBe`), and the `it.each` covers all five. A late come-back after a
  completed sign-in stays `signedIn` (in `drive.log`). Coming back from a sign-in that started in
  `failed` clears the error, which matches the "no alert" the HANDOFF promises. The switch stays
  exhaustive (`satisfies never`).
- **Serial queue.** I probed with the real `apps/web/src/state/serialQueue.ts`, the real use-cases
  and `createInMemoryIdentity`:
  - While the page is away, a `restoreSession` queued behind `signIn` waits.
  - After `comeBack()`, events run `signInAbandoned→signedOut`, then `noSessionFound` (ignored), and
    the state ends `signedOut`.
  - A second sign-in leaves again and comes back again.
  - With `failing: ["redirectToSignIn"]`, the queue never blocks (`sessionFailed→failed`, then the
    restore runs).
- **Never throws.** `neverThrows.test.ts` passes unchanged. `fakeIdentity`'s redirect resolves at
  once, so the drained `signIn` case now ends `signInStarted, signInAbandoned`. The caller's
  `throw()` after the first event and every rejecting or throwing port still end with
  `sessionFailed` and the fallback. A rejected redirect never also yields `signInAbandoned`
  (red-tested).
- **`comeBack()` versus `holding`/`release`/`failing`:**
  - A held redirect has not left, so `comeBack()` ignores it until it is released.
  - `failing` rejects at once and never joins `away`.
  - `comeBack()` empties `away` before resolving, so later redirects wait for the next one.
  - Keeping `comeBack()` apart from `release` is right: `release` means "now and later", and a
    come-back is one-shot.
  - Recording `redirects` on arrival (deviation 2 in SUMMARY) matches `calls`.
- **Port contract.** The `ports.ts` doc matches oidc-client-ts 3.5.0 as oidc-adapter's (c)
  describes it: resolves on `pageshow`, rejects only if building the request fails. The merged
  adapter (`redirectToSignIn: (returnTo) => manager.signinRedirect({ state: returnTo })`) already
  satisfies it, and nothing needs to change there. `ports.ts` is not listed in the DAG row's files,
  but its doc comment is where this contract belongs. It is a doc-only edit, so it is acceptable.
- **No conflict with the merged oidc-adapter.** `git diff --stat HEAD feat/web-auth` shares no file
  with this node. The node does not touch `packages/adapters/index.ts`, `biome.jsonc` or the
  lockfile. `oidcIdentity.test.ts` does not use `createInMemoryIdentity`.
- **Layers and glossary.** No new imports. The adapter still imports only types from
  `@nanite/use-cases`. Names use User and Sign in, and "session" never means a Conversation.
- **HANDOFF for `web-wiring`.** It covers the event table (never settles / resolves / rejects), the
  reducer rule, the queue blocking behind a clicked "Sign in" in app tests, how to test Back
  (`comeBack()`, then "Sign in" enabled with no alert), and "never await the `signIn` task". That is
  enough to write `signing-in.test.tsx` without deadlocking, apart from nit 1. `renderApp` will need
  an `identity` option so that a test holds the object it calls `comeBack()` on. That is implied,
  and it is `web-wiring`'s to build.
- **Tests would catch regressions.** I reproduced three `red-tests.md` entries on a scratch copy:
  1. Reducer always `signedOutState`: 5 "ignores an abandoned sign-in while …" fail.
  2. Joining `away` before `arrive`: "does not bring back a held redirect …" fails.
  3. Waiting in `away` before `failIfTold`: "rejects redirectToSignIn when told to fail" times out.
- **Manual steps.** Steps 1 and 2 (202 and 86 tests) match my code-check run. Step 3 (`drive.mjs`)
  ran with `exit=0`, and its output is byte-identical to `drive.log`.
- **Evidence.** The baseline counts (195 / 83) are in `00-baseline.log`. The +7 / +3 deltas match the
  added tests. SUMMARY claims nothing its logs do not show, and it lists the bfcache behaviour of a
  real browser as unverified. There are no screenshots, and this node has no UI.
- **Check command.** `timeout 300 pnpm code-check` in the worktree exited **0** with no
  diagnostics. Biome lint ran with `--error-on-warnings`, and every package's tests passed
  (use-cases 202, adapters 86, components 34, widgets 39, features 71, apps/web 33).

The scratch copy and the probe scripts were deleted. No processes were left running.
