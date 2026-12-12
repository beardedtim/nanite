# Red tests: web-wiring

Every case in `apps/web/test/signing-in.test.tsx` (11 tests, 13 behaviours) went red under one deliberate bug, run by
`red.py` (backs the file up, applies the bug, runs the one test with `vitest run -t`, restores, and
compares sha256 before and after). Full output: `red-runs.log` (last run, after the final code
change, review round 1; all 13 restores report `byte-identical`).

| # | Behaviour | Deliberate bug (file: change) | Test that went red | Failure excerpt |
| - | --------- | ----------------------------- | ------------------ | --------------- |
| 1 | Sign in comes back to the page **and query** | `shell/Shell.tsx` `returnPath`: `return location;` (query dropped) | leaves for the sign-in page, to come back to the page and query the User was on | `expected [ '/notes' ] to deeply equal [ '/notes?x=1' ]` |
| 2 | Back from the sign-in page offers Sign in again | `state/SessionStateProvider.tsx`: `signIn` folds only its first event | offers Sign in again when the User comes Back from the sign-in page | `Cannot find element … getByRole('button', { name: 'Sign in' })` |
| 3 | The callback URL leaves history | `screens/auth-callback/AuthCallbackScreen.tsx`: `navigate(returnTo)` without `replace` | finishes signing in at the callback … | `expected [ …(2) ] to deeply equal [ '/notes?x=1' ]` |
| 4 | "Signing in…" while the callback works | `AuthCallbackScreen.tsx`: renders `null` instead of the status | finishes signing in at the callback … | `Cannot find element with locator: page.getByRole('status')` |
| 5 | Callback handled once under StrictMode | `AuthCallbackScreen.tsx`: ref guard removed | finishes signing in at the callback … | `expected [ 'handleSignInCallback', …(2) ] to deeply equal [ Array(2) ]` |
| 6 | Restore first, then callback: ends signed in | `AuthCallbackScreen.tsx`: skips the callback unless the status is still `checking` | ends signed in when the stored Session was read before the callback | `Cannot find element … getByText('alice')` |
| 7 | An unsafe return path goes home | `packages/use-cases/identity/safeReturnTo.ts`: returns its input unchanged | goes home, not off the site, when the callback's return path is unsafe | `Cannot find element … heading { name: 'Home' }` |
| 8 | A failed callback says so and links home (failure read from state, not the path) | `AuthCallbackScreen.tsx`: navigates whenever a path resolved | says so, and links home, when the callback fails | `Cannot find element … heading { name: 'Signing in didn't work' }` |
| 9 | A stored Session shows on open | `SessionStateProvider.tsx`: restore on mount removed | shows who the User is signed in as when the app opens | `Cannot find element … getByText('alice')` |
| 10 | Sign out ends the Session | `SessionStateProvider.tsx`: `signOut` does nothing | shows Sign in once the Session has ended | `Cannot find element … getByRole('button', { name: 'Sign in' })` |
| 11 | Sign out with the provider unreachable shows no error | `SessionStateProvider.tsx`: dispatches `sessionFailed` when `signOut` returns false | shows Sign in, with no error, even when the provider cannot be reached | `expected document not to contain element, found <div` (the alert) |
| 12 | Sign in from the failed callback page comes back Home, not to the used callback URL | `Shell.tsx` `returnPath`: the `/auth/callback` → `/` branch removed | comes back to Home when the User signs in again from the failed callback page | `expected [ Array(1) ] to deeply equal [ '/' ]` |
| 13 | A used callback with a stored User ends on Home, signed in (deviation 8) | `AuthCallbackScreen.tsx`: `signedIn` also requires `returnTo !== "/"` | goes Home, still signed in, when a used callback is opened again | `Cannot find element … heading { name: 'Home', level: 1 }` |

Rerun: `python3 .verification/feat-web-auth/web-wiring/red.py` from the worktree root (it
rewrites `red-runs.log`).
