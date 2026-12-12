# Hand-off notes from node `scripted-start`

## For `app-journeys`

- `createScriptedAssistant` now sends `started` itself: at a `{ start: true }` step, or else just
  before the first non-empty `say`, or else just before `finished`. A Reply that fails or is aborted
  first never sends it. So `[{ hang: true }]` keeps the Reply Waiting until Stop, with no
  `started` chunk, which is what the "Stop while waiting" journey needs.
- `{ start: true }` may appear at most once and never after a `say` that sends text; breaking either
  rule fails the Reply (`The Assistant's script is invalid`) before any chunk is sent.
- `echoScriptWith(waitMs, startWaitMs)` now takes two arguments. `echoScript` waits
  `echoStartWaitMs` (300 ms, exported from `@nanite/adapters`) before it starts. No app test uses
  `echoScript` today; only `main.tsx` does.
- Stop's guard is `stopGuardMs = 400` in `packages/widgets/composer/stopGuard.ts`; the 500 ms is the
  app tests' `pastStopGuardMs`. 300 ms is below both.
