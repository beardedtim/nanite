# Red tests: web-shells

Script: `node .verification/feat-public-and-authed-shells/web-shells/red-tests.mjs` (from the repo
root). For each behaviour it backs up the file (in a `mkdtemp` folder, removed at the end), plants
one bug, runs the tests that guard it, restores the file, and compares the bytes with the backup.
Full output: `red-tests.log`. Every bug went red, and every file restored byte-identical
(`all red and restored: true`).

| Behaviour | Bug planted | Test(s) that went red | Failure (excerpt) |
| --- | --- | --- | --- |
| A7 sign-in prompt | `AuthedShell` renders `{children}` instead of `SignInPrompt` when signed out | opening-signed-in-pages: "asks the User to sign in…", "names the Assistant…" | `Cannot find element with locator: page.getByRole('heading', { name: 'Sign in to continue', level: 1 })` |
| A7 prompt while redirecting | `SignInPrompt` button `disabled={false}` | "asks the User to sign in…" | `expect(element).toBeDisabled()` … did not succeed in time |
| A8 loading screen | `loading` Manifest renders the page in the shell | "shows the loading screen, with no navigation…" | `expected document not to contain element, found <nav` |
| A9 Not found | Section check replaced by `true` | "links only the Sections the Manifest lists…" | `Cannot find element with locator: …{ name: 'Not found', level: 1 }` |
| A9/A10 links from the Manifest | Header links every Section regardless of the Manifest | "links only…", "/ and /about … linking no Section…", "shows no error, and no Section links…" | `expected [ 'Home', 'Notes', 'Assistant', …(1) ] to deeply equal [ 'Home', 'Assistant', 'About' ]` / `[ 'Home', 'About' ]` |
| A11 messages | Alert shows "Something went wrong." instead of the Manifest's error | "says the app could not load…", "tells the User to sign in again…" | `Cannot find element … getByText('Could not load the app. Check your connection, then try again.')` |
| A11 Try again | `retry` does nothing | "shows the page after Try again…" | `Cannot find element … { name: 'Notes', level: 1 }` |
| A12 sign-out drops the Manifest | No `forget` on sign-out, and the state is not masked by User ID | "asks the User to sign in, and drops the Manifest's links" | `expected [ 'Home', 'Notes', 'Assistant', …(1) ] to deeply equal [ 'Home', 'About' ]` |
| A13 name from the Manifest | Account `userName` from the Session only | "names the User as the Manifest does…" | `Cannot find element … getByText('Alice Liddell')` |
| A18 same User signs in again | Load guard keeps the last ID through `undefined` | signing-in: "loads the Manifest again, without remounting the app" | `expected 1 to be 2` |
| A18 nothing remounts | Children of the provider keyed by User ID (as a `key` on the provider would) | signing-in: "finishes signing in at the callback…" | `expected [ 'handleSignInCallback', …(2) ] to deeply equal [ Array(2) ]` (the callback ran again after the remount) |
| A21 Suspense inside the shell | `ScreenFrame` without its `Suspense` | loading-a-page: both tests | `Cannot find element with locator: page.getByRole('navigation', { name: 'Primary' })` |

Not made red on its own: the ticket that ignores a load still running for an earlier sign-in (see
SUMMARY.md, Unverified). Results are also tagged with their User ID, which already hides a stale
result whenever the ID differs; the ticket only matters when the same User signs in again while
their first load is still running, and no test can see the difference.
