# Hand-off: web-shells

## For docs

File names and behaviours that differ from, or add to, plan "Design → 4. App":

- `src/shell/` now holds: `Header.tsx`, `PublicShell.tsx`, `AuthedShell.tsx`, `SignInPrompt.tsx`,
  `LoadingScreen.tsx`, `PageErrorBoundary.tsx` (unchanged), and three the plan did not name:
  - `ShellLayout.tsx`: the page both shells share (the column, `Header`, `<main>`). The Authed
    Shell's failed-Manifest and Not found states use it directly.
  - `ScreenFrame.tsx`: `PageErrorBoundary` around a `Suspense` (fallback `<p role="status">Loading…</p>`),
    used by both shells around their screen.
  - `returnPath.ts`: `returnPath` lives here, not in `Header.tsx` (Biome's
    `useComponentExportOnlyModules` forbids exporting a function from a component module). Both
    the header's Sign in and the sign-in prompt use it.
- `Shell.tsx` is gone.
- The sign-in prompt's heading is a Chakra `Heading as="h1"`. The other screens use a bare `<h1>`.
- New test file `apps/web/test/loading-a-page.test.tsx` (A21) beside
  `opening-signed-in-pages.test.tsx`. The second A18 test ("signing in again as the same User")
  is in `signing-in.test.tsx`, not `opening-signed-in-pages.test.tsx`: that file hit Biome's
  300-line limit, and the test belongs with the callback test it complements.
- `renderApp` exports `testUser` (`{ id: "user-test", name: "test" }`), its default signed-in User.
- The Manifest reloads for the same User only if the app **renders** while the ID is `undefined`
  (the effect watches rendered state). In the real app the callback waits on a token request, so
  `completing` always renders. With the in-memory identity answering at once, React batches
  `completing` and `signedIn` into one render, so that test holds `handleSignInCallback`. If the
  ADR describes "alice → undefined → alice loads again", it holds for any callback that takes a
  render's time, which every real one does.

## For the orchestrator (A15/A24)

- `pnpm dev` forwards `/api/*` to `API_PROXY_TARGET` (default `http://localhost:8787`). The proxy
  key is `"/api/"`, so a bare `/api` (no slash) is not proxied.
- `proxy-check.sh` proves the forwarding against a stand-in server on 18787, not the real API.
