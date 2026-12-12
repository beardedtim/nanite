# Review 1: account-feature

VERDICT: CHANGES REQUESTED

The code is sound and I would approve it as is. The two should-fix findings are in the evidence
files: a manual-test **Expect** that the real run doesn't show, and a hand-off note that its own
screenshots contradict. Both take a few minutes to fix.

## Findings

### should-fix

1. **`MANUAL_TEST_STEPS.md:20-26` (step 1): part of the Expect never appears.** The Expect says
   "The run lists `account/account.test.tsx` with 7 tests: …" and names all seven. The command as
   written (`timeout 300 pnpm --filter @nanite/features test`) uses Vitest's default non-TTY
   reporter. That reporter prints only `Test Files  7 passed (7)` / `Tests  67 passed (67)`, with no
   file names and no test names. I ran it in a scratch copy and the output has no line containing
   `account`. Failure scenario: the orchestrator runs the step exactly as written, can't see the
   listed tests, and must either fail the step or accept an Expect it never observed. Fix: add
   `--reporter=verbose` to the command (`timeout 300 pnpm --filter @nanite/features test --reporter=verbose`).
   I checked that this prints all seven
   `✓ |chromium| account/account.test.tsx > Account > …` lines with the names given.

2. **`HANDOFF.md:8-11`: the note about header height is contradicted by its own screenshots.** The
   note says the header "must keep its height and layout without" `Account`. It gives a flex row
   with `justify="space-between"` and `align="center"` as the example, then says "The screenshots
   in this folder use that layout". In those screenshots the row is 760×49 when `checking` and
   `completing` render nothing (`01`, `04`). It is 760×61 in every other status (`02`, `03`, `05`,
   `06`). The `sm` button is taller than the link text, so the row grows by 12px. I measured the
   PNG headers and regenerated the screenshots in a scratch copy: same sizes. Failure scenario:
   `web-wiring` follows the note and pads the header row (as the note's border advice suggests). On
   every page load the header then grows 12px when the restore settles from `checking`, and the
   page content below it jumps. Fix: say that the example layout does **not** keep the height, and
   tell `web-wiring` to reserve it, for example with `minH` on the header row at least the `sm`
   button's height, or to leave the vertical padding on `Navigation` only. With `py="3"` on
   `Navigation`, its 48px is already taller than the 32px button.

### nit

3. **`Account.tsx:42-64`: empty name and empty alert.** The contract types `userName` and `error`
   as `string | undefined` in every status. I probed both cases. `{ status: "failed" }` with no
   `error` renders `<div role="alert">` holding only the icon and an empty title, so a screen reader
   announces an alert with no text. `{ status: "signedIn" }` with no `userName` renders an empty
   `<p>`. Today this relies on `web-wiring` always passing both values, and the plan's reducer does
   set them. Cheap hardening if you want it: fall back to fixed copy for the error. Alternatively,
   state the guarantee in the contract's JSDoc ("always set while `failed`"), which partly exists
   already.
4. **`SUMMARY.md:41-43` (deviation 2): "landmark" is the wrong word.** `role="group"` is not an
   ARIA landmark role. The deviation is still right; only the wording is off. Say "one named group".
5. **`MANUAL_TEST_STEPS.md:50-52` (step 3):** `git status --short packages/features` shows the
   untracked folder as one line, `?? packages/features/account/`, not the three files the Expect
   puts in brackets. `git status --short --untracked-files=all packages/features` would list them.

## Deviations

- **Exported `AccountStatus`: accepted.** ARCHITECTURE.md says a feature "must export exactly
  these three things". The features package already exports supporting types next to the three
  (`NavigationLink`, `NotesListEntry`, `NoteChanges`), and the doc's own example contract uses a
  named `ChatStatus`. The contract's shape matches §4 exactly, so a `Shell` written against the
  plan's inline union still type-checks. Naming the union also lets `Shell` type its
  `SessionState` → status mapping. `web-wiring` can still do everything the plan asks.
- **`role="group"` named "Account": accepted.** It is valid ARIA (a group may be named with
  `aria-label`). It is announced as "Account, group", and it gives `web-wiring`'s app tests a
  role-and-name scope, which is TESTING.md's preferred query. It is absent in `checking` and
  `completing`, so it adds no empty group. It adds no other semantics and conflicts with nothing in
  §5.
- **Screenshot harness kept out of the suite: accepted.** It is in the evidence folder and is
  removed again in manual step 3.

## What I checked and found sound

- **Scope:** only `packages/features/account/**` and `packages/features/index.ts`, as the DAG row
  says. Nothing imports `@nanite/use-cases`, an adapter, another feature or an auth library.
  `package.json` is unchanged.
- **Context contract (ARCHITECTURE.md):** names follow the rule (`AccountContract`,
  `AccountContext`, `useAccount`). `createContext<… | null>(null)` has no usable default, and the
  accessor throws with the standard message. `signIn` and `signOut` are written as properties.
  Identity reaches the feature only through the contract. The switch is exhaustive
  (`satisfies never`, the same pattern as `Transcript.tsx`).
- **§4 table:** each status renders what the table says. Verified in the tests, in my markup
  probe and in all six screenshots, which I opened. Copy is "Sign in", "Signing in…" (real
  ellipsis), "Sign out", and the name and alert as given.
- **Accessibility:**
  - Chakra's `Button` passes `disabled` through to a native `disabled=""` (seen in the probe DOM),
    so "Signing in…" is announced as unavailable and can't be activated.
  - React reuses the same `<button>` node from `signedOut` to `redirecting`. Chrome keeps focus on
    it (probed), so focus doesn't jump to `<body>` before the page leaves for Keycloak.
  - Chakra 3.38's `Alert.Root` has **no** default role (checked in `dist/esm/components/alert/alert.js`),
    so the explicit `role="alert"` is needed, and it is present. The alert mounts with its text
    already inside it, so it is announced on insertion.
  - The indicator `<svg>` has no accessible name, so it adds nothing to what is announced.
- **Tests (TESTING.md):** role-and-name queries throughout. Visible text is used only for the name,
  which is allowed. The fake contract records calls in an array, with no spies or mocks. The test
  file name is kebab-case and sits next to the unit. The `checking` and `completing` tests assert
  that no group, button or alert exists, so an empty wrapper would also fail them.
- **Red tests:** I reproduced three of `red-tests.md`'s entries in a scratch copy, and each failed
  the named test (exit 1, 1 failed | 6 passed):
  - removing `disabled` fails "shows a disabled button…"
  - `onClick={signIn}` on "Sign out" fails "shows who is signed in…"
  - returning a default from `useAccount` fails "fails loudly without a provider"

  I also dropped `role="alert"`, and "shows what went wrong…" failed. The files were restored and
  `cmp`-identical.
- **Manual steps 2 and 3:** run as written in a scratch copy. 6 passed, and the six PNGs were
  produced (dimensions as noted in finding 2). Cleanup works.
- **Evidence:** `SUMMARY.md` claims nothing its files don't show. It discloses the one "no tests"
  flake of the harness, which I didn't see in my run. `code-check.log` matches my run.
- **Check command:** `timeout 300 pnpm code-check` in the worktree exited **0**. fmt, lint
  (`--error-on-warnings`, no infos), types and all test suites passed, with no diagnostics
  (features: 7 files, 67 tests). I deleted the scratch copy, and none of my processes are still
  running.
