# Summary: docs node

## Files changed

- `.docs/GLOSSARY.md`: **Manifest** and **Section** under `## Identity`, each with an _Avoid_ line.
- `.docs/ARCHITECTURE.md`: layout comments (`main.tsx`, `routes.tsx`, `shell/`); "Routes, shells
  and screens" (heading renamed) describes one or more shells chosen per route, a shell gating on app
  state (the Authed Shell waits for the Session and the Manifest), links ADR 0005; "Only routes,
  shells and screens may import the router."
- `.docs/TESTING.md`: "Services and contract tests" documents `http/test/routeOwners.ts`, each
  adapter's own check, `http/routes.contract.test.ts`, and what a new route/adapter adds; "Where tests
  live" names the shared support; the app row and "Screens and shells" wording say shells.
- `.docs/adr/0005-signed-in-pages-wait-for-the-manifest.md`: new, in the format of 0001–0004.
- `packages/adapters/AGENTS.md`: the three contract test files; slow-test paths add
  `http/httpManifestApi.ts`, `http/test/routeOwners.ts`, `shared/accessToken.ts`,
  `shared/sectionIds.ts`, and the `ManifestApi` port / `Manifest` in `packages/use-cases/manifest/`;
  route ownership in the "add a route" paragraph; a separate `## Adding a Section` heading listing
  all five places (`SectionId`, `everySectionId`, the API's `Section.id` union and `manifestFor`,
  `apps/web/src/sections.ts`, a route inside `<AuthedShell section="…">` in `apps/web/src/routes.tsx`).
- `services/api/AGENTS.md`: a new route also needs an entry in
  `packages/adapters/http/test/routeOwners.ts` and a use in its owner's contract test.

## Claims and evidence

- A17 passes: `criteria-checks.log`, `criteria.md`.
- `pnpm check:fmt` exits 0 after the fix-round-1 edits: `check-fmt.log`. The full `pnpm code-check`
  was not rerun after fix round 1 (coordinator's instruction).
- `pnpm code-check` exited 0 with no warnings before fix round 1: `check.log` (test counts equal the
  baseline in `00-baseline.log`: lib 6, components 34, use-cases 268, adapters 164, widgets 41,
  features 71, web 46).
- Every file the docs name in `packages/` exists: MANUAL_TEST_STEPS step 10 (run).
- No ADR index exists: `git ls-files '*.md' | xargs grep -n "adr/"` finds only the ADR links inside
  ARCHITECTURE.md (0002, 0004); README.md and ARCH_DIAGRAMS.md list no ADRs. ARCHITECTURE now links
  0005 the same way. ARCH_DIAGRAMS.md does not draw the shell, so it needed no change.

## Red tests

Not applicable: this node changes only Markdown and adds no tests.

## Deviations

- `main.tsx`'s layout comment now reads "entry: builds the adapters and renders `App`". The old
  "mounts the shell and the routes" is no longer true (the route table picks the shell), and
  `main.tsx` today builds the adapters and renders `App`, as TESTING.md already says.
- TESTING.md's "Where to fake" row and bullet say "shells" instead of "the shell", so they stay
  correct with two shells. Not listed in the plan; a wording fix in a file the node owns.
- ADR 0005 also names Decision 21's consequence (no Section links and no error on a public page
  after a failed Manifest) and a fourth considered option from Decision 7 (loading the Manifest only
  on signed-in pages). Both come from the plan's Decisions.
- `packages/adapters/AGENTS.md` adds how to add a Section (from the adapters hand-off notes), under
  its own heading, naming the app's `sections.ts` and `routes.tsx` by the plan's names.
- `services/api/AGENTS.md` is outside the plan's list of docs. It gains one sentence on
  `routeOwners.ts`, so someone adding an API route learns the same rule as in
  `packages/adapters/AGENTS.md` (fix round 1, review nit 3).
- Fix round 1 also: ARCHITECTURE "Routes, shells and screens" now says each path maps to one screen
  and one shell, a shell may render a loading screen, sign-in prompt or Not found in the screen's
  place, and the Authed Shell needs the Manifest to list the page's Section. ADR 0005's "sign-in
  prompt and loading screen are app components" moved from Consequences into the decision text.
- Review nit 6 (naming `SectionId`/`ManifestError` in the slow-test list) was rejected by the
  coordinator: "the `ManifestApi` port and `Manifest`" already covers the contract.

## Unverified

- The app file names in ADR 0005 and their behaviour (`src/shell/Header.tsx`, `PublicShell.tsx`,
  `AuthedShell.tsx`, `src/state/ManifestStateProvider.tsx`, `src/sections.ts`, `src/config.ts`,
  `vite.config.ts` reading `API_PROXY_TARGET`, `apps/web/.env.example`) are taken from the plan; the
  `web-shells` node builds them in parallel and I did not read its worktree. Recheck after merge
  (MANUAL_TEST_STEPS, "Not covered"). This includes `apps/web/src/sections.ts` and
  `<AuthedShell section="…">` in the adapters AGENTS.md Section recipe.
- The full `pnpm code-check` after fix round 1 (only `check:fmt` was run, as instructed).
