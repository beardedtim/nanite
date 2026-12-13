# Manual test steps: Search the Fathers, on its own page and in the Assistant's Workspace

Everything runs from the repo root. Text evidence is packed; read it with
`tar -xJf .verification/feat-search-workspace/evidence.tar.xz -C .verification/feat-search-workspace`.
The final run's outputs are in `final/` inside the archive.

## Setup

```sh
pnpm install
pnpm --filter @nanite/app-web exec playwright install chromium   # first run on a machine only
# Docker must be running for steps 2 and 6–8.
```

## Steps

1. `pnpm code-check`
   **Expect:** exit 0, no warnings. Tests: lib 6, components 34, use-cases 387, adapters 239, widgets 75,
   features 97, apps/web 98. (evidence: `final/check.log`)

2. `pnpm test:slow`
   **Expect:** exit 0; services/api 77 passed, packages/adapters 37 passed. `services/api/test/v0.test.ts`
   and `packages/adapters/http/httpManifestApi.contract.test.ts` expect sections `notes, assistant, search`.
   (evidence: `final/test-slow.log`)

3. `bash .verification/feat-search-workspace/search-adapter/verify-corpus.sh`
   (needs network access to ccel.org)
   **Expect:** 27 `OK` lines, each naming a `ccel.org/ccel/schaff/…` page, and last line
   `27 Passages, 27 rows, 0 failures`; exit 0. `corpus-sources.md` (in the archive, `search-adapter/`)
   has one row per Passage. (evidence: `final/a16-verify-corpus.log`)

4. Open `https://ccel.org/ccel/schaff/npnf101.vi.X.XXVII.html` and find the text of `augustine-too-late`
   in `packages/adapters/memory/fathersAfterNicaea.ts`.
   **Expect:** "Too late did I love Thee, O Fairness, so ancient, and yet so new! … Thou wert with me, but
   I was not with Thee." word for word, in Book X, chapter XXVII.

5. `bash .verification/feat-search-workspace/feature-call-domain/A17-docs.sh`
   **Expect:** `problems: 0`, exit 0. Then `grep -n -E '^\*\*(Search|Passage|Filter)\*\*' .docs/GLOSSARY.md`
   **Expect:** three entries under `## Search`. (evidence: `final/a17-docs.log`)

6. Start the app: `setsid task dev > dev.log 2>&1 < /dev/null & PID=$!`, then wait until
   http://localhost:5173 answers. Run
   `PORT=5173 bash .verification/feat-search-workspace/search-section/screenshots.sh`
   **Expect:** exit 0 and these lines (evidence: `final/browser-search-page.log`, `search-section/*.png`):
   ```
   nav links: ["Home","Notes","Assistant","Search","About"]
   Search link href: /search
   saw: Searching…
   Augustine filter, items: 3, all Augustine: true
   Load more still there at the end: 0
   wide, panel open, results list visible: true
   wide, back on /search, box holds: god
   phone, panel open, results lists in main: 0
   phone, back on /search with a Passage open, box holds: grace
   phone, focus is inside the panel: true
   ```

7. With the app still running: `PORT=5173 bash .verification/feat-search-workspace/workspace/screenshots.sh`
   **Expect:** exit 0 and lines including (evidence: `final/browser-workspace.log`, `workspace/*.png`):
   `A20 Workspace after a plain message: 0`,
   `A11 reply: "AssistantSearching for “grace”.Opened Search for “grace”"`, `A11 Workspace h2: "Search"`,
   `A11 box value: grace`, `A12 box value: prayer`, `A12 era after the new Launch: "" (Any era)`,
   `A12 Feature Call lines: ["Opened Search for “grace”","Opened Search for “prayer”"]`,
   `A14 Workspace after Close Workspace: 0`, `A14 Workspace after /notes and back: 0`,
   `A14 new Launch reopens it, box value: god`, `A15 tabs: ["Chat","Search"]`,
   `A15 Search selected: true, Chat selected: false`, and
   `A15 after choosing Chat, Chat selected: true, Conversation visible: true, Workspace visible: false`.

8. With the app still running: `PORT=5173 bash .verification/feat-search-workspace/workspace/manual-steps.sh`
   **Expect:** exit 0 and `step 10: Workspace 0, Message focused true`,
   `step 11: tab list named "Chat and Workspace", Search selected true, Search focused true`,
   `step 15: tabs 0, Conversation visible true, Workspace visible true`.
   Then stop the app: `kill -- -$PID`. (evidence: `final/browser-workspace-steps.log`)

9. By hand, in a browser at http://localhost:5173 (with `task dev` running), signed in as `alice` / `alice`:
   open **Search**, search `god`, choose an Era, press **Load more**, open a Passage, and close it. Then on
   **Assistant**, send `search for grace`, then `search for prayer`, then **Close Workspace**.
   **Expect:** what steps 6–7 print. Judge by eye that the page looks right in light and dark mode (not
   checked by any script).

## Not covered

- Dark mode was not looked at by anyone.
- The failure states (A8) and a superseded search (A9) are proven by app tests only. The in-memory search
  never fails or answers out of order in the running app.
- Screen-reader announcements are reasoned from the markup, not heard.
