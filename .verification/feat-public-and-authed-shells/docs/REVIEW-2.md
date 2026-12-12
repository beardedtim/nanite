# Review 2: docs

VERDICT: APPROVE

## Criteria

- **A17: PASS.** I re-ran every check from the worktree root, and each grep exits 0:
  - "Manifest" matches in all three files: GLOSSARY:23 and :28, ARCHITECTURE:398, and ADR 0005
    lines 1, 3, 5, 7, 21 and 28.
  - "httpManifestApi" matches in adapters AGENTS.md lines 9 and 17.
  - "routeOwners" matches in TESTING lines 81, 88 and 106.
  - GLOSSARY has `**Section**:` at line 27, with `_Avoid_: Module, app, area` at line 29.
  - ADR 0005's Consequences still name the header remount and focus loss (line 25), and that
    `pnpm dev` needs the API (line 26).
- **Check command:** `timeout 300 pnpm check:fmt` exits 0 ("All matched files use Prettier code
  style!"). As you asked, I did not run the full `pnpm code-check`.

## Round 1 findings

1. **Resolved.** The "Adding a Section" recipe is now under its own `## Adding a Section` heading in
   `packages/adapters/AGENTS.md`, with five places in order.
   - Steps 1–3 match the code: `SectionId` in `use-cases/manifest/manifest.ts`, then
     `everySectionId` in `shared/sectionIds.ts`, then the API's `Section.id` union and
     `manifestFor` in `services/api/src/manifest/manifest.ts:5-20`. The order is right: after step 1
     the adapters fail to compile until step 2, as the text says.
   - Steps 4–5 (`apps/web/src/sections.ts`, and `routes.tsx` with `<AuthedShell section="…">`) are
     app claims. Re-check them after `web-shells` merges.
2. **Resolved.** ARCHITECTURE now reads "Each path maps to one screen and one shell". It says a
   shell may render a loading screen, a sign-in prompt or Not found in the screen's place, and that
   the Authed Shell also needs the Manifest to list the page's **Section**. This matches plan §4.
   One new nit, below.
3. **Resolved.** `services/api/AGENTS.md:10-12` now points to `routeOwners.ts` and to
   `packages/adapters/AGENTS.md`. It is accurate. It falls outside the plan's list of doc files,
   but it is a fair deviation: one sentence, and it is true of the code.
4. **Resolved.** ADR 0005 line 3 now carries the sign-in prompt and loading screen sentence in the
   decision body. Consequences (lines 25–29) no longer include it.
5. **Resolved.** MANUAL_TEST_STEPS step 5 now lists four Considered Options and five Consequences,
   and its line numbers (25–29) match the file. I ran the new step 9
   (`grep -n -A1 "routeOwners" services/api/AGENTS.md`) as written, and its output matches the
   Expect exactly.
6. **Rejection accepted.** `ManifestApi.load` returns `Result<Manifest, ManifestError>`
   (`ports.ts:23`), and `Manifest.sections` is `SectionId[]`. So "the `ManifestApi` port or
   `Manifest`" already covers both.

## New findings

- **nit:** `.docs/ARCHITECTURE.md:396-397`. "While it waits, it may render something else in the
  screen's place, such as a loading screen, a sign-in prompt or Not found." The shell is not waiting
  when it shows Not found: the Manifest has loaded and does not list the Section. Suggest "Until it
  can render the screen, it may render…", or drop "While it waits,". It is wording only, and no rule
  is affected.

## App claims still to re-check after `web-shells` merges

These are the same as in round 1, plus:

- `apps/web/src/sections.ts` holds each Section's link.
- `apps/web/src/routes.tsx` puts each Section's route inside `<AuthedShell section="…">`.

## Round 3

VERDICT: APPROVE

- **Round 2 nit resolved.** `git diff feat/public-and-authed-shells -- .docs/ARCHITECTURE.md` shows
  the sentence now reads "Until it can render the screen, it may render something else in its place,
  such as a loading screen, a sign-in prompt or Not found." Nothing else in the section changed.
- `timeout 300 pnpm check:fmt` exits 0.
- **nit:** `.docs/ARCHITECTURE.md:398-399`. The rewrap left a short line, "once the", with the rest
  of its sentence on the next line. Markdown renders it the same and Prettier accepts it (prose is
  not rewrapped), so it is cosmetic. Joining the two lines would match the file's ~100-column wrap.
