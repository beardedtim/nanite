# Manual test steps: docs for the Public and Authed Shells and the Manifest

## Setup

From the repo root: `pnpm install`. Nothing needs to run; every step reads files.

## Steps

1. `grep -n "Manifest" .docs/GLOSSARY.md .docs/ARCHITECTURE.md .docs/adr/0005-*.md`
   **Expect:** exit 0, with matches in all three files, including these lines (ADR lines cut here):

   ```
   .docs/ARCHITECTURE.md:398:**Session** is signed in, the **Manifest** has loaded, and the Manifest lists the page's **Section**.
   .docs/adr/0005-signed-in-pages-wait-for-the-manifest.md:1:# Signed-in pages sit in an Authed Shell that waits for the Manifest, and public pages in a Public Shell that never waits
   .docs/GLOSSARY.md:23:**Manifest**:
   ```

   (evidence: `criteria-checks.log`)

2. `grep -n "httpManifestApi" packages/adapters/AGENTS.md`
   **Expect:** exit 0, and:

   ```
   9:- `http/httpManifestApi.contract.test.ts`: the Manifest adapter, with a verifier that accepts one
   17:- anything under `http/`, including `http/httpManifestApi.ts` and `http/test/routeOwners.ts`;
   ```

3. `grep -n "routeOwners" .docs/TESTING.md`
   **Expect:** exit 0, and:

   ```
   81:- `http/test/routeOwners.ts` names, for each route the API offers, the client adapter that owns it
   88:A new route needs an entry in `routeOwners.ts` and a test in its owner's contract file that uses it.
   106:  (`contract.ts`, `routeOwners.ts` and the database helpers) is in `packages/adapters/http/test/`,
   ```

4. `sed -n '/^## Identity/,/^## Chat/p' .docs/GLOSSARY.md`
   **Expect:** after **Sign out**, two new entries in the same three-line format as the others:
   `**Manifest**:`, its definition, `_Avoid_: Config, bootstrap, profile`; then `**Section**:`, its
   definition, `_Avoid_: Module, app, area`.

5. `cat .docs/adr/0005-signed-in-pages-wait-for-the-manifest.md`
   **Expect:** the same sections as ADRs 0001–0004 (a `#` title, decision paragraphs,
   `## Considered Options`, `## Consequences`).
   - The decision names: the Public Shell and Authed Shell chosen by the route table with URLs
     unchanged; what the Authed Shell shows (loading screen, "Sign in to continue", error and "Try
     again", Not found); "The sign-in prompt and the loading screen are app components in
     `src/shell/`, not a feature"; the Manifest (name and Sections), loaded once each time a User
     becomes signed in on any page, used by the header in both shells, Section links only from a
     loaded Manifest; the token reaching the adapter as an `AccessTokenSource`, not through the
     `Identity` port; `VITE_API_BASE_URL` (default `/api`) and `API_PROXY_TARGET` (default
     `http://localhost:8787`) and why there are two.
   - Four Considered Options: one shell that changes with the Session plus a guard on each page; a
     URL prefix (`/app/notes`); CORS instead of a dev proxy; loading the Manifest only on signed-in
     pages.
   - Five Consequences (lines 25–29): "The header remounts … So keyboard focus returns to the start
     of the page."; "`pnpm dev` alone no longer reaches a Section. It needs the API running too: the
     compose stack (`services/api/compose.yaml`) and `pnpm dev:api`."; a token that expires between
     the check and the request shows "Your Session has ended. Sign out, then sign in again."; line 28
     "A signed-in User on a public page whose Manifest failed sees no error and no Section links. …";
     line 29 "A `VITE_API_BASE_URL` on another origin needs CORS on that server." The sign-in prompt
     line is no longer under Consequences.

6. `sed -n '/^## Repository layout/,/^services\//p;/^#### Routes, shells and screens/,/^### services/p' .docs/ARCHITECTURE.md`
   **Expect:** the layout lines read `main.tsx      # entry: builds the adapters and renders \`App\``,
   `routes.tsx    # route table: path → shell and screen` and
   `shell/        # the shells: persistent chrome around the screens`. The section is headed
   "Routes, shells and screens", says an app has one or more shells chosen per route by the route
   table ("Each path maps to one screen and one shell."), that a shell may gate what it renders on
   app state (the Authed Shell waits for the **Session**, the **Manifest**, and the Manifest listing the page's **Section**, and may render a
   loading screen, a sign-in prompt or Not found in the screen's place), links ADR 0005, and reads
   "Only routes, shells and screens may import the router."

7. `sed -n '/^## Where to fake/,/^## Tooling/p' .docs/TESTING.md`
   **Expect:** the table row reads `app (shells, screens, routes)`; "Screens and shells are
   **never** tested against fake feature contracts"; "Services and contract tests" lists
   `routeOwners.ts`, each adapter's own check, and `http/routes.contract.test.ts` (every offered route
   has an owner, every owned route is offered), and says a new HTTP adapter adds its routes there;
   "Where tests live" names the shared support in `packages/adapters/http/test/`.

8. `cat packages/adapters/AGENTS.md`
   **Expect:** three contract test files listed (`httpNotesRepository`, `httpManifestApi`,
   `routes`); the slow-test path list includes `http/httpManifestApi.ts`, `shared/accessToken.ts`,
   `shared/sectionIds.ts`, and "the `ManifestApi` port or `Manifest` in
   `packages/use-cases/manifest/`"; a separate `## Adding a Section` heading with five numbered
   places: `SectionId`, `shared/sectionIds.ts` (`everySectionId`), the API's `Section.id` union and
   `manifestFor`, `apps/web/src/sections.ts`, and a route in `<AuthedShell section="…">` in
   `apps/web/src/routes.tsx`.

9. `grep -n -A1 "routeOwners" services/api/AGENTS.md`
   **Expect:** exit 0, and:

   ```
   11:`packages/adapters/http/test/routeOwners.ts`, and a use in its owner's contract test (see
   12-`packages/adapters/AGENTS.md`).
   ```

10. `ls packages/adapters/http packages/adapters/http/test packages/adapters/shared packages/use-cases/manifest`
   **Expect:** every file the docs name exists: `httpManifestApi.ts`,
   `httpManifestApi.contract.test.ts`, `httpNotesRepository.contract.test.ts`,
   `routes.contract.test.ts`, `test/contract.ts`, `test/routeOwners.ts`, `shared/accessToken.ts`,
   `shared/sectionIds.ts`, `manifest/manifest.ts`, `manifest/ports.ts`.

11. `pnpm fmt && pnpm check:fmt; echo "exit=$?"`
    **Expect:** `exit=0` and "All matched files use Prettier code style!" (evidence:
    `check-fmt.log`). The full `pnpm code-check` from before fix round 1 is in `check.log`.

## Not covered

- The app files the ADR and ARCHITECTURE name (`src/shell/Header.tsx`, `PublicShell.tsx`,
  `AuthedShell.tsx`, `src/state/ManifestStateProvider.tsx`, `src/sections.ts`, `src/config.ts`,
  `apps/web/.env.example`) are built by the `web-shells` node in parallel. These docs name them as
  the plan does; step 10 does not check them. Recheck after `web-shells` merges:
  `ls apps/web/src/shell apps/web/src/state/ManifestStateProvider.tsx apps/web/src/sections.ts apps/web/src/config.ts apps/web/.env.example`.
