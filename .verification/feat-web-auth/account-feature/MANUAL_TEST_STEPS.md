# Manual test steps: the `Account` feature

`Account` is not wired into the app yet (`web-wiring` does that), so it has no URL. These steps drive
the real component through its test harness in a real Chromium (Vitest browser mode). No dev server
is needed.

## Setup

From the repository root (or the worktree root), with dependencies installed:

```sh
pnpm install
pnpm --filter @nanite/app-web exec playwright install chromium   # first run on a machine only
```

## Steps

1. Run `timeout 300 pnpm --filter @nanite/features test --reporter=verbose` (no `--` before the
   flag: this pnpm passes a `--` on to Vitest, which then drops the reporter and prints no test
   names).
   **Expect:** exit code 0; the summary reads `Test Files  7 passed (7)` and `Tests  71 passed (71)`
   (60 before this node). The run prints 11 lines starting `✓ |chromium| account/account.test.tsx > Account >`,
   ending in: "offers nothing while checking", "offers nothing while completing", "offers to sign
   in when the User is signed out", "shows a disabled button while it leaves to sign in", "shows who
   is signed in, and signs them out", "shows what went wrong, and lets the User try again", "still
   says what went wrong when the error is undefined", "still says what went wrong when the error is
   \"\"", "still says the User is signed in when the name is undefined", "still says the User is
   signed in when the name is \"\"", "fails loudly without a provider".

2. Render `Account` in every status and take a screenshot of each in a stand-in header row:

   ```sh
   cp .verification/feat-web-auth/account-feature/account-screenshots.test.tsx packages/features/account/
   (cd packages/features && timeout 300 pnpm exec vitest run account/account-screenshots.test.tsx)
   ls packages/features/account/__screenshots__/
   ```

   **Expect:** `Tests  6 passed (6)`, and six PNGs in `packages/features/account/__screenshots__/`.
   Open each:
   - `01-checking.png` and `04-completing.png`: only the links Home, Notes, Chat; nothing on the
     right. (recordings: `01-checking.png`, `04-completing.png`)
   - `02-signedOut.png`: a "Sign in" button at the right. (recording: `02-signedOut.png`)
   - `03-redirecting.png`: a greyed-out, disabled "Signing in…" button. (recording:
     `03-redirecting.png`)
   - `05-signedIn.png`: the name "alice" then a "Sign out" button. (recording: `05-signedIn.png`)
   - `06-failed.png`: a red alert reading "Signing in didn't work. Try again." then a "Sign in"
     button. (recording: `06-failed.png`)

3. Clean up step 2: `rm -r packages/features/account/__screenshots__ packages/features/account/account-screenshots.test.tsx`
   **Expect:** `git status --short --untracked-files=all packages/features` shows exactly four
   lines: ` M packages/features/index.ts`, and `??` for `packages/features/account/Account.tsx`,
   `packages/features/account/AccountContext.ts` and `packages/features/account/account.test.tsx`.

## Not covered

- `Account` inside the real `Shell` header next to `<Navigation />`, and the contract built from
  the session state: that is `web-wiring`'s.
- Keyboard focus behaviour when the status changes (for example, focus on "Sign in" when it turns
  into the disabled "Signing in…" button); the page navigates away to Keycloak at that point.
