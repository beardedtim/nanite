# Manual test steps: the Manifest domain (`packages/use-cases/manifest/`)

This node has no UI. Every step drives the real `loadManifest` and `manifestReducer` through their
unit tests, against fake `ManifestApi`s.

## Setup

From the repo root:

```sh
pnpm install
```

## Steps

1. `pnpm --filter @nanite/use-cases test`
   **Expect:** ends with `Test Files  27 passed (27)` and `Tests  268 passed (268)`, exit code 0.
   (evidence: `criterion-A5.log`)

2. `pnpm --filter @nanite/use-cases exec vitest run manifest --reporter=verbose`
   **Expect:** `Tests  23 passed (23)`, and these passing tests among them:
   - `loadManifest > reports loading, then the Manifest, and returns it`
   - `loadManifest > reports a failure, with a message for the User, when the API is unauthorized`
     (message `Your Session has ended. Sign out, then sign in again.`)
   - `... when the API is unavailable` and `... when the API is unreadable`
     (message `Could not load the app. Check your connection, then try again.`)
   - `loadManifest on a Manifest API that throws > ends in manifestFailed and returns undefined, without throwing`
   - `loadManifest on a Manifest API that rejects > ends in manifestFailed and returns undefined, without throwing`
   - `manifestReducer > is loading from <idle|loading|loaded|failed>, clearing the Manifest and any error`
   - `manifestReducer > is loaded with the new Manifest from <each status>, with no error`
   - `manifestReducer > is failed with the message from <each status>, dropping any Manifest`
   (evidence: `manifest-tests-verbose.log`)

3. `bash .verification/feat-public-and-authed-shells/domain/red-tests.sh`
   **Expect:** 10 sections, each printing `RED as expected. Failures:` and `restored: byte-identical`,
   ending with `script exit=0`; afterwards `git status --short packages/use-cases/manifest` shows no
   modified tracked files (the folder is new, so it may show as untracked `??` until committed).
   (evidence: `red-tests.log`)

4. `grep -nE "loadManifest|manifestReducer|initialManifestState|manifestFailedMessage|manifestSessionEndedMessage|ManifestApi|ManifestError|ManifestPorts|ManifestEvent|ManifestState|ManifestStatus|LoadManifestInput|SectionId|Manifest," packages/use-cases/index.ts`
   **Expect:** every name listed appears, types under `export type { ... }`.

5. `pnpm code-check`
   **Expect:** exit code 0, no warnings. (evidence: `check.log`)

## Not covered

- Any adapter (`createHttpManifestApi`, `createInMemoryManifestApi`), the API route, and the web app:
  other nodes.
