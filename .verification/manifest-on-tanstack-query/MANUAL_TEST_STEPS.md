# Manual test steps: the Manifest on TanStack Query

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/manifest-on-tanstack-query/evidence.tar.xz -C .verification/manifest-on-tanstack-query`.

For the whole change on `manifest-on-tanstack-query`. Run every step from the repo root.

## Setup

```sh
pnpm install
pnpm --filter @nanite/app-web exec playwright install chromium   # first run on a machine only
docker compose -f services/api/compose.yaml up -d --wait          # Postgres and Keycloak (steps 9-12)
```

Port 5173 must be free: Keycloak accepts sign-in only from `http://localhost:5173`.

## Steps

1. `pnpm fmt && git status --short -- . ':!.verification' && pnpm code-check; echo "exit=$?"`
   **Expect:** no file listed by `git status` (fmt changed nothing), then `exit=0` with no warnings;
   tests lib 6, components 34, use-cases 268, adapters 165, widgets 41, features 71, app-web 62.
   (evidence: `check-final.log`)
2. `grep -n "@tanstack/react-query" pnpm-workspace.yaml apps/web/package.json; grep -rln "@tanstack/react-query" packages/*/package.json services/*/package.json; echo "exit=$?"`
   **Expect:** `pnpm-workspace.yaml:…:  "@tanstack/react-query": 5.108.4` (the line above it is
   `# Server-state cache (apps only)`) and `apps/web/package.json:…: "@tanstack/react-query": "catalog:",`,
   then `exit=1` (no package or service lists it). (evidence: `A1-grep.log`)
3. `bash .verification/manifest-on-tanstack-query/a2-import-rule.sh`
   **Expect:** `error tanstack-query-only-in-apps: packages/features/index.ts → @tanstack/react-query`,
   `with import: check:deps exit=2`, `restore: cmp identical`, `restored: check:deps exit=0`.
   (evidence: `A2-import-rule.log`)
4. `grep -nE "latestTicket|createSerialQueue|lastSeenUserId|heldReducer" apps/web/src/state/ManifestStateProvider.tsx; echo "exit=$?"; grep -n "useQuery\|ManifestLoadFailed" apps/web/src/state/ManifestStateProvider.tsx`
   **Expect:** `exit=1`, then lines with `useQuery`, `class ManifestLoadFailed`,
   `throw new ManifestLoadFailed(state)` and `error instanceof ManifestLoadFailed`.
   (evidence: `A3-A6-A7-greps.log`)
5. `git diff main -- apps/web/test/`
   **Expect:** `signing-in.test.tsx` and `renderApp.tsx` absent; `opening-signed-in-pages.test.tsx`
   adds only "shows the loading screen, not the failure, while Try again loads";
   `loading-a-page.test.tsx` and `recovering-from-a-broken-page.test.tsx` only import
   `QueryStateProvider` and wrap their tree in it. (evidence: `A4-test-diffs.log`)
6. `bash .verification/manifest-on-tanstack-query/red-a5-a6.sh`
   **Expect:** under `A5: retry does nothing`, `× shows the loading screen, not the failure, while Try
   again loads` and `× shows the page after Try again, once the Manifest loads`; under `A6: rule 2
   returns loading`, five failures including `× says the app could not load, with the header and Try
   again` and `× tells the User to sign in again when the API no longer accepts their Session`; each
   followed by `restore: cmp identical`; then `Tests  62 passed (62)`, `restored run exit=0`. Takes
   about a minute. (evidence: `red-a5-a6.log`)
7. `bash .verification/manifest-on-tanstack-query/red-a9-hold.sh`
   **Expect:** `× holds a load made after hold(), even after an earlier release(), until the next
   release()`, `broken run exit=1`, `restore: cmp identical`, `Tests  14 passed (14)`,
   `restored run exit=0`. (evidence: `red-a9-hold.log`)
8. `ls .docs/adr/0006-*.md; grep -in tanstack .docs/ARCHITECTURE.md`
   **Expect:** `.docs/adr/0006-the-web-app-caches-the-manifest-with-tanstack-query.md`, and the
   Enforcement bullet "Only apps may import TanStack Query (`@tanstack/*`)…". (evidence:
   `A3-A6-A7-greps.log`)
9. Start `pnpm dev:api` and `pnpm dev` in two terminals. In a fresh browser tab with the Network
   panel open, open `http://localhost:5173/notes`, click Sign in, and sign in on Keycloak with the
   test user from `services/api/compose.yaml` (alice).
   **Expect:** back on `/notes`: links Home, Notes, Assistant, About; Account "alice"; the Notes page
   ("New note", "No notes yet"). (evidence: `A8-1-signed-in-notes.jpg`)
10. Reload `/notes`, and filter the Network panel on `manifest`.
    **Expect:** exactly one `GET http://localhost:5173/api/v0/manifest`, answered 200.
11. Switch to another tab for a few seconds, then back.
    **Expect:** still exactly one `GET /api/v0/manifest`.
12. Click Sign out in the header.
    **Expect:** after Keycloak's sign-out, Home with links Home and About and a Sign in button
    (`A8-2-after-sign-out-home.jpg`). Open `http://localhost:5173/notes`: "Sign in to continue",
    "Sign in to open Notes." and a Sign in button (`A8-3-notes-after-sign-out.jpg`).
13. Stop both servers.

## Not covered

- The loading screen in a real browser: the local API answers too fast to see it. The app tests
  cover it (held Manifest, and the new Try again test).
- A query error that is not a failed load (provider rule 3): checked by reading the code only, by the
  plan's Decision 4.
- A load for an earlier User finishing after a different User signs in without signing out (a plan
  follow-up).
- Offline behaviour in a real browser (`networkMode: "always"`).
