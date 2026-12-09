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

| Under test                   | Render                                      | Fake                                                       | Assert on                                        |
| ---------------------------- | ------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------ |
| widget / feature             | the unit inside `<XxxContext value={fake}>` | its own contract                                           | what it shows; what it asks the contract to do   |
| app (shell, screens, routes) | the whole app through `renderApp()`         | the edge only: the URL, and adapters behind use-case ports | what the user sees; the URL; what reached a port |

- A widget's or feature's contract is its whole world, so a fake contract is the honest seam. Record
  the calls it makes (`navigatedTo.push(to)`), and don't use spies.
- Screens and the shell are **never** tested against fake feature contracts. A screen's whole job is
  turning the URL and app state into contracts; faking them would test nothing that can break.
  Render the real app and fake only what lies outside it.
- `apps/<name>/src/App.tsx` is the composition root. `main.tsx` and `test/renderApp.tsx` both render
  it, so tests exercise the real wiring. When an app gains use-case ports, `App` takes the adapters
  as a prop and `renderApp` passes in fakes.

Why: the contract and port seams are part of the architecture, so they change only when behaviour
changes. Faking anything between them couples the test to how the layers are composed today.

## Where tests live

- Widgets and features: next to the unit, as `kebab-name.test.tsx`.
- Apps: in `apps/<name>/test/`, named for what the user does (`navigation.test.tsx`), not for the
  screen that does it. A user journey often crosses screens.

## Tooling

Tests run in a real Chromium through **Vitest browser mode** (`@vitest/browser-playwright`) and
render with `vitest-browser-react`. Use `expect.element(locator)` for anything that may settle
asynchronously; it retries until it passes or times out.

- `pnpm test` runs every package's tests. `pnpm code-check` runs them too.
- The first run on a machine needs a browser: `pnpm --filter @nanite/app-web exec playwright install chromium`.

Visual regression (`toMatchScreenshot`) is not set up yet. It will slot into the same runner.

## Enforcement

Biome GritQL plugins in `.biome/` fail lint on:

- `vi.mock`, `vi.doMock` and `vi.spyOn`.
- `getByTestId(...)` and `data-testid` attributes anywhere.
