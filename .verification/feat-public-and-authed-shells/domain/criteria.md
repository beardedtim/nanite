# Criteria: node `domain`

## A5: `loadManifest` and `manifestReducer` behave as designed

- **Check run:** `pnpm --filter @nanite/use-cases test`
- **Saw:** `Test Files  27 passed (27)`, `Tests  268 passed (268)`, exit=0 (`criterion-A5.log`;
  baseline was 25 files / 245 tests, `00-baseline.log`).
- Tests present (`manifest-tests-verbose.log`):
  - each event: `manifestLoading`, `manifestLoaded`, `manifestFailed` from each of idle, loading,
    loaded, failed (`manifestReducer.test.ts`), and the events `loadManifest` yields on success and
    on each failure (`loadManifest.test.ts`);
  - each error kind's message: unauthorized → "Your Session has ended. Sign out, then sign in
    again.", unavailable and unreadable → "Could not load the app. Check your connection, then try
    again.";
  - a throwing `ManifestApi` (and a rejecting one) ends in `manifestFailed` with
    `manifestFailedMessage`, returns `undefined`, and `drain` does not throw.
- Each went red once (`red-tests.md`).
- **PASS**
