# Review 1: docs

VERDICT: APPROVE

## Criteria

- A17: PASS. Run from the worktree root:
  - `grep -n "Manifest" .docs/GLOSSARY.md .docs/ARCHITECTURE.md .docs/adr/0005-*.md` exits 0, with
    matches in all three (GLOSSARY:23, :28; ARCHITECTURE:398; ADR 0005: 1, 3, 5, 7, 21, 28).
  - `grep -n "httpManifestApi" packages/adapters/AGENTS.md` exits 0 (lines 9, 17).
  - `grep -n "routeOwners" .docs/TESTING.md` exits 0 (lines 81, 88, 106).
  - GLOSSARY has `**Section**:` (27) with `_Avoid_: Module, app, area` (29). **Manifest** (23) has
    `_Avoid_: Config, bootstrap, profile` (25).
  - ADR 0005's Consequences cover the focus loss on the header remount (line 25) and that `pnpm dev`
    needs the API running (line 26).
- Check command: `timeout 300 pnpm check:fmt` exits 0 ("All matched files use Prettier code
  style!"). As instructed, I did not run the full `pnpm code-check`. The implementer's `check.log`
  shows `exit=0`, with test counts equal to `00-baseline.log`.

## Findings

No blockers and nothing should-fix. Nits only:

1. **nit**: `packages/adapters/AGENTS.md:31-33`. The "Adding a Section" paragraph reads like a
   complete recipe (SectionId → `shared/sectionIds.ts` → API `manifestFor`), but it misses two steps:
   - The API's own `Section.id` union in `services/api/src/manifest/manifest.ts:5` must change
     before `manifestFor` can return the new ID. It is in the same file, so this is minor.
   - The app's link in `apps/web/src/sections.ts` must be added, plus a route in an
     `<AuthedShell section=…>`.

   Failure scenario: someone adds a Section following only this paragraph. Adapters and API accept
   it, but if `sections.ts` is not an exhaustive `Record<SectionId, …>`, the header shows no link.
   Suggest ending with "then its link in `apps/web/src/sections.ts` and its route" once the app
   merges, or saying the list covers the adapters and the API only. The paragraph also sits under
   `## Slow tests`, though it is not about slow tests.
2. **nit**: `.docs/ARCHITECTURE.md:388-389, 396-398`. "Each path maps to exactly one screen, inside
   exactly one shell" is true of the route table. Per the plan, though, the Authed Shell renders
   other things in the screen's place: `NotFoundScreen` for an unlisted Section, and `PublicShell`
   around the sign-in prompt, so one shell nests another. "A shell may gate what it renders on app
   state" covers this loosely. Line 397 ("renders its screen only once the Session is signed in and
   the Manifest has loaded") also leaves out "and lists its Section". Suggest: "…has loaded and
   lists its Section; until then it renders a loading screen, a sign-in prompt, an error or Not found
   in the screen's place." No rule is contradicted. It is a precision gap.
3. **nit**: `services/api/AGENTS.md:9-10` (outside the node's planned files) still says only "The
   client adapters' contract test fails until both sides agree." It is still true, but someone
   adding an API route who reads only this file will not learn about `routeOwners.ts` until
   `routes.contract.test.ts` fails. Consider one clause pointing to `packages/adapters/AGENTS.md`.
4. **nit**: `.docs/adr/0005-…md:30`. "The sign-in prompt and the loading screen are app components
   in `src/shell/`, not a feature" is a decision (plan Decision 19), not a consequence. It belongs in
   the body. Harmless.
5. **nit**: `MANUAL_TEST_STEPS.md` step 5. The **Expect** lists three Considered Options, but the
   ADR has four (it adds "Loading the Manifest only on signed-in pages"). It also leaves out the
   Decision 21 consequence (line 28) and the sign-in-prompt line (30). The step is not wrong, but it
   is incomplete for someone checking the ADR against it.
6. **nit**: `packages/adapters/AGENTS.md:21-23`. The slow-test list names "the `ManifestApi` port or
   `Manifest`". `SectionId` and `ManifestError` (same folder) also shape the wire schema and the
   contract assertions. Name them, or say "anything in `packages/use-cases/manifest/` that `ports.ts`
   or `manifest.ts` exports".

## Recorded deviations

- `main.tsx` layout comment ("entry: builds the adapters and renders `App`"): sound. The old text
  was already stale, and the new text matches `apps/web/src/main.tsx` today.
- TESTING "Where to fake" row and bullet say "shells": sound, and needed for consistency.
- ADR 0005 adds Decision 21's consequence and Decision 7's alternative as a considered option: sound.
  Both are plan Decisions, and the option is phrased like the others ("We rejected it: …").
- adapters AGENTS.md "adding a Section" paragraph: sound in intent and accurate for what it lists.
  It comes from the adapters HANDOFF. See nit 1 for its gaps.

## Accuracy against built code (checked, sound)

- TESTING "Services and contract tests" and adapters AGENTS.md match the code:
  - `http/test/routeOwners.ts` (map, `RouteOwner = "notes" | "manifest"`, `GET /v0/manifest` →
    `manifest`).
  - `http/routes.contract.test.ts` (two tests: every offered route has an owner, and every owned
    route is offered).
  - Each contract file ends with "uses every route it owns".
  - `recording()` in `http/test/contract.ts` fails the test for a route the API does not offer.
  - `database.ts`/`globalSetup.ts` are in `http/test/`.
  - The Manifest contract test's verifier accepts one known token (`acceptTheKnownToken`).
  - `unusedOnPurpose` and `/v0/hello` are gone from all repo docs (grep).
- `shared/sectionIds.ts`: "fails to compile until listed" matches the `everySectionId` conditional
  type. Both `httpManifestApi.ts` and `inMemoryManifestApi.ts` read it, so listing it as a slow-test
  path is right.
- The adapters AGENTS.md "Why:" matches `.dependency-cruiser.mjs`: `use-cases-type-only` (:70-75)
  and `service-standalone`.
- ADR 0005 matches the code:
  - `AccessTokenSource`/`createOidcAccessToken` are exported from `packages/adapters/index.ts`. The
    token is read per call, and an expired token gives `undefined`.
  - `GET /v0/manifest` exists.
  - The "Your Session has ended. Sign out, then sign in again." text is in `loadManifest.ts:37`.
  - The Manifest is the web app's first API call: notes still use `createLocalStorageNotesRepository`
    in `main.tsx`.
- ARCHITECTURE's "Only routes, shells and screens may import the router" does not contradict
  `router-only-in-apps` (which constrains only `packages/`). No `.dependency-cruiser.mjs` rule names
  `src/shell` or `src/screens`.
- Voice and format:
  - ADR 0005 has the same shape as 0001–0004: a sentence title, context, `## Considered Options`
    with "We rejected it:", and `## Consequences`.
  - Glossary entries follow the three-line format, with terms bolded on first use (**User**,
    **Sections**, **Sign out**, **Session**, **Assistant**).
  - The ARCHITECTURE change keeps its "Why:" paragraph and extends it.
- Every "For docs" note in `adapters/HANDOFF.md` is reflected.
- I ran manual test steps 1–4, 6 and 7 as written. Output matched each **Expect**.
- `SUMMARY.md` claims only what its logs show. Absolute `/home/...` paths appear only in vitest
  output inside logs, which the user allows.

## App-specific claims to re-check after `web-shells` merges

These are judged against the plan only, and all of them match it:

- ADR 0005 file names:
  - `apps/web/src/shell/PublicShell.tsx`, `src/shell/AuthedShell.tsx`, `src/shell/Header.tsx`
  - `src/state/ManifestStateProvider.tsx`, `src/sections.ts`, `src/config.ts`
  - `apps/web/vite.config.ts`, `apps/web/.env.example`
  - Sign-in prompt and loading screen components in `src/shell/`.
- Environment variables:
  - `VITE_API_BASE_URL` defaults to `/api` and is read in `src/config.ts`.
  - `API_PROXY_TARGET` defaults to `http://localhost:8787` and is read in `vite.config.ts`, with
    `/api` stripped (`/api/v0/manifest` → `GET /v0/manifest`).
  - `.env.example` documents both, and that a `VITE_API_BASE_URL` on another origin needs CORS.
- Route split:
  - Public Shell: Home, About, Not found and the callback.
  - Authed Shell: Notes and the Assistant.
- Authed Shell behaviour:
  - Full-page loading screen with no header while the Session is being checked.
  - Signed out: "Sign in to continue" plus a button, with no automatic redirect.
  - Loading screen again while the Manifest loads.
  - Failure: header, error and "Try again".
  - Unlisted Section: Not found.
- Manifest and header behaviour:
  - The Manifest loads on any page each time a User becomes signed in, and is dropped at Sign out.
  - The header is used in both shells: Home, then the Manifest's Sections in order, then About.
    Only Home and About show while loading or after a failure.
  - The Account shows the Manifest's name once loaded, else the Session's.
  - A failed Manifest on a public page shows no error and no Section links.
- Consequences:
  - The header remounts between shells, so focus returns to the page's start.
  - `pnpm dev` needs `services/api/compose.yaml` and `pnpm dev:api` to reach a Section.
- ARCHITECTURE layout:
  - `routes.tsx` is "path → shell and screen".
  - `shell/` holds the shells.
  - Nothing outside routes, shells and screens imports `wouter`, so
    `src/state/ManifestStateProvider.tsx` must not.
- GLOSSARY: a Section's link appears only when the loaded Manifest lists it.
- Nit 1's suggested addition (`apps/web/src/sections.ts`), and whether `sections.ts` is exhaustive
  over `SectionId`.
