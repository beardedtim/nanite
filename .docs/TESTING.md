# Testing

These are the rules for testing UI in `nanite`. Like [`ARCHITECTURE.md`](ARCHITECTURE.md), they are
rules, and each comes with the reason for it.

## The rule behind every other rule

**A test fails only when a user, or the world outside the app, would notice a difference.**

If you could rewrite a feature, swap a widget or reshape the contexts without changing what the user
sees or what reaches a port, no test should break. A test that breaks on such a change describes the
implementation, not the behaviour, and it costs time without catching bugs.

## What to assert on

| Assert on ✅                                                              | Avoid ❌                                       |
| ------------------------------------------------------------------------- | ---------------------------------------------- |
| Roles and accessible names: `getByRole("link", { name: "About" })`        | Class names, `data-testid`, DOM structure      |
| Visible text and state: `aria-current`, disabled, expanded, checked       | Snapshots of markup                            |
| The URL after an interaction                                              | Which feature or widget rendered, or its props |
| What the unit under test hands to its seam (a contract call, a port call) | `vi.mock`, `vi.spyOn`, internal state          |

Query the way users and assistive tech find things: by role and accessible name first, then label,
then visible text. If an element can't be found that way, a screen reader can't find it either; fix
the markup, not the query.

Why: roles, names and URLs are the parts of the UI that users depend on. Markup structure and
component boundaries are free to change.

## Where to fake: one level down, at the seam

Each layer is tested at its own boundary, and faked only at the seam it is built on.

| Under test                    | Render                                                                                    | Fake                                                       | Assert on                                        |
| ----------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------ |
| widget / feature              | the unit inside `<XxxContext value={fake}>` and `<XxxActionsContext value={fakeActions}>` | its own contract: state and actions                        | what it shows; which actions it calls            |
| app (shells, screens, routes) | the whole app through `renderApp()`                                                       | the edge only: the URL, and adapters behind use-case ports | what the user sees; the URL; what reached a port |

- A widget's or feature's contract is its whole world, so a fake contract is the honest seam. Fake
  both halves: a plain state contract, and actions that record the calls the unit makes
  (`navigatedTo.push(to)`). Don't use spies.
- Screens and shells are **never** tested against fake feature contracts. A screen's whole job is
  turning the URL and app state into contracts; faking them would test nothing that can break.
  Render the real app and fake only what lies outside it.
- `apps/<name>/src/App.tsx` is the composition root. `main.tsx` and `test/renderApp.tsx` both render
  it, so tests exercise the real wiring. When an app gains use-case ports, `App` takes the adapters
  as a prop and `renderApp` passes in fakes.

Why: the contract and port seams are part of the architecture, so they change only when behaviour
changes. Faking anything between them couples the test to how the layers are composed today.

## Failures at a port

A port returns its expected failures as values (see
[Ports and failures](ARCHITECTURE.md#ports-and-failures)), so tests treat them as values too.

- A fake port fails by returning an `err` of the port's error type. It does not throw or reject.
- The shared port suites check each failure as the `err` an adapter returns, with its `kind`, not
  with `rejects.toThrow(...)`.
- Each use-case that calls a port is tested against a fake of that port that **throws**, standing
  in for a bug. It proves the safety net: the use-case still reports a failure and returns, and
  nothing escapes it. The tests need not sit in a file called `neverThrows`: chat's are the
  throwing clock and IDs in `prepareMessage.test.ts` and the throwing-Assistant cases in
  `sendMessageFailure.test.ts`.

Why: what reaches the caller is the `Result`, so that is what the test asserts on. Without the
throwing fakes, nothing would show that a bug still ends as a failure event rather than an uncaught
error.

## Services and contract tests

A service is tested at its HTTP seam, against a real database. Tests send requests to the app that
`createApi` returns (`api.request(...)`) and assert on the status, the body, and what a later request
reads back. Each test gets a fresh database, and the database is never faked: the SQL is the part
most likely to break.

A client adapter for a service is proven by a **contract test**: the adapter talks to the real
service in-process, on a real database. Where a port has a shared suite (for notes,
`describeNotesRepository`), the contract test runs it. The contract tests also fail when a client
uses a route the service does not offer, and when the service offers a route no client uses:

- `http/test/routeOwners.ts` names, for each route the API offers, the client adapter that owns it
  (`GET /v0/manifest` → `manifest`).
- Each HTTP adapter's contract file fails on a request to a route the API does not offer, and ends
  by checking that it used every route it owns.
- `http/routes.contract.test.ts` checks that every route the API offers has an owner, and that every
  owned route is offered.

A new route needs an entry in `routeOwners.ts` and a test in its owner's contract file that uses it.
A new HTTP adapter adds its routes there, under its own name.

These are **slow tests**. They run in Node, not Chromium, they need Docker (Testcontainers starts a
database for the run), and they run with `pnpm test:slow`, not `pnpm test`.

Why: the wire and the database are the seams a service is built on. A fake database would test our
guess at Postgres, and a fake service would test our guess at the API, which is the very thing the
contract test exists to check. The contract files run apart, so none of them sees every route used.
The map lets each file check only its own routes, while one test still catches a route nobody uses.

## Where tests live

- Widgets and features: next to the unit, as `kebab-name.test.tsx`.
- Apps: in `apps/<name>/test/`, named for what the user does (`navigation.test.tsx`), not for the
  screen that does it. A user journey often crosses screens.
- Services: in `services/<name>/test/`, with the database helpers (`globalSetup.ts`, `database.ts`).
- Contract tests: next to the client adapter, as `<adapter>.contract.test.ts`. Their shared support
  (`contract.ts`, `routeOwners.ts` and the database helpers) is in `packages/adapters/http/test/`,
  and the check across all of them is `http/routes.contract.test.ts`.

## Tooling

Tests run in a real Chromium through **Vitest browser mode** (`@vitest/browser-playwright`) and
render with `vitest-browser-react`. Use `expect.element(locator)` for anything that may settle
asynchronously; it retries until it passes or times out.

- `pnpm test` runs every package's tests, one package at a time. `pnpm code-check` runs them too.
- While you work, run the tests of the package you changed (`task test:pkg PKG=<package>`), and
  leave `pnpm test` for the check at the end.
- Every browser-mode config spreads `browserTests(playwright())` from
  [`vitest.browser.config.mts`](../vitest.browser.config.mts) into its `test`. It caps `maxWorkers` at 4, so a run
  opens at most 4 test files at once however many cores the machine has, and fewer on a small
  machine (Vitest's default there: one fewer than the cores, at least 1).
- `pnpm test:slow` runs the slow tests: each service's tests and the client adapters' contract tests,
  in Node. It needs Docker running, and `code-check` does not run it.
- The first run on a machine needs a browser: `pnpm --filter @nanite/app-web exec playwright install chromium`.

Why: several agents often test on one machine at the same time. A run that sizes itself to the whole
machine (one page per core, several packages at once) starves the others, until clicks take
seconds and tests hit their timeouts. A small, fixed budget per run keeps parallel runs fast enough.

Visual regression (`toMatchScreenshot`) is not set up yet. It will slot into the same runner.

## Enforcement

Biome GritQL plugins in `.biome/` fail lint on:

- `vi.mock`, `vi.doMock` and `vi.spyOn`.
- `getByTestId(...)` and `data-testid` attributes anywhere.
