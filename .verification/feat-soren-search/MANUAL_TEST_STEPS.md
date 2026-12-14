# Manual test steps: Search the Fathers with Soren's real search

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/feat-soren-search/evidence.tar.xz -C .verification/feat-soren-search`.

Every step below was run by the orchestrator on the final commit of `feat/soren-search`. Each
piece's own steps (and the scripts they cite) are in `domain-shape/`, `api-search/`,
`http-adapter/` and `docs/` inside the archive.

## Setup

From the repo root, with Docker running:

```sh
pnpm install
pnpm --filter @nanite/app-web exec playwright install chromium   # first run on a machine only
```

For steps 4–12 you also need Soren, from Soren's own repo, migrated and indexed (`task up`,
`uv run soren catalogue migrate`, `uv run soren index`), then its API. Soren's `task api` binds
`0.0.0.0` (visible on the LAN); to keep it on this machine run instead:

```sh
uv run --env-file .env.dev soren-api --host 127.0.0.1    # in Soren's repo; listens on :9900
```

Then, here: `task dev` (the API on :8787, the Assistant on :8788, the web app on :5173). Soren's
data changes over time, so totals and counts below are what this run saw, not fixed values.

## Steps

1. `pnpm code-check`
   **Expect:** exit 0, no warnings; lib 6, components 37, use-cases 390, adapters 267, widgets 85,
   features 100, web 119 (982 before this change). (evidence: `final/check.log`)

2. `pnpm test:slow`
   **Expect:** exit 0; assistant 68, api 170 (102 before), adapters 65 (52 before).
   (evidence: `final/slow.log`)

3. `bash .verification/feat-soren-search/final/criteria.sh`
   **Expect:** exit 0. The Search types as designed; `git grep` for "sect" in `apps packages`
   prints nothing; Home line 41 reads "narrow by author, era or tradition"; `main.tsx` uses only
   `createHttpSearchApi`; every docs grep finds its lines and the repo-wide "sect" grep finds only
   `.docs/GLOSSARY.md:125:_Avoid_: Sect, denomination`; `task --list` shows the `dev` and
   `api:search` lines with `SOREN_URL`; About, the search box and the Search page's own line are
   unchanged. (evidence: `final/criteria.log`)

4. `task api:search -- grace`
   **Expect:** JSON with 10 `passages`, a numeric `total` (83239 in this run) and `"next": "10"`;
   `facets.types` is Writings and Bible with `"count": null`; authors most first with counts; eras
   in date order; each tradition followed by its families ("Early church", "Early church (Greek)"…).
   (evidence: `final/a11-api-search.json`)

5. Open `http://localhost:5173/search`, sign in as the test user (`alice`), search "grace".
   **Expect:** Soren's passages, "Showing 10 of 83239 passages", and four selects: Type, Author,
   Era, Tradition. (evidence: `final/a11-01-grace-10-of-total.jpg`)

6. Click **Load more**.
   **Expect:** "Showing 20 of 83239 passages".

7. Choose Type **Bible**, then **Writings**.
   **Expect:** Bible: only verses ("Romans 11:6", "John 1:16 (footnote)"), "Showing 10 of 640
   passages", no era in their details. Writings: only writings, "Showing 10 of 81993 passages".
   (evidence: `final/a11-02-type-bible.jpg`)

8. Open the **Author** select, then choose its second name.
   **Expect:** names with counts, most first ("C. H. Spurgeon · 19734", "Matthew Henry · 4949"…);
   choosing "Matthew Henry · 4949" gives "Showing 10 of 4949 passages", all by him.

9. Set Author back to "Any author"; open **Era** and choose "Constantine to c. 600".
   **Expect:** only eras with matches, in date order, each with a count; the choice gives "Showing
   10 of 294 passages" (Cassian, Augustine).

10. Set Era back; choose Tradition **Protestant (Lutheran)**, then open the first passage.
    **Expect:** "Showing 10 of 1443 passages"; the panel's details read "Martin Luther · De Servo
    Arbitrio … · Reform and expansion (1500-1660) · Catholic, Protestant (Lutheran)"; its text is
    the whole passage (1406 characters, against a 299-character summary in the list), ending with
    its source "… › Section CLVII.". (evidence: `final/a11-03-lutheran-passage-open.jpg`)

11. Stop Soren. Change any Filter; then start Soren, click **Try again**; stop Soren and open
    another passage.
    **Expect:** "Could not search right now." with Try again, the page still usable; Try again
    with Soren back brings the results back; the passage panel shows "Could not open this
    passage." with Try again, and the list stays. (evidence: `final/a11-04-soren-stopped-search.jpg`,
    `final/a11-05-soren-stopped-passage.jpg`)

12. Start Soren, then restart the API as `SOREN_URL=http://127.0.0.1:1 task dev:api` (or the whole
    stack with `SOREN_URL=http://127.0.0.1:1 task dev`). Run `task api:search -- grace`, then
    change a Filter in the browser.
    **Expect:** `{"error":"Search is unavailable."}`, and "Could not search right now." on the page.
    (evidence: `final/a11-06-soren-url-port-1.jpg`)

## Not covered

- Typing and clicking by a person. The browser was driven by an automation tool whose typed keys
  and clicks did not reach the page's handlers. So the search text, the Filters and the buttons
  were set and clicked through the page's own DOM events (`input`, `change`, `click`). The
  results are the app's; the way they were triggered differs from a person's.
- `task dev`'s own start was replaced by `task services:up` plus `task dev:api`,
  `task dev:assistant` and `task dev:web`, so that stopping it would not export Keycloak's realm
  over `services/api/keycloak/nanite-realm.json` (unchanged afterwards, checked by `md5sum`).
- Sefaria and pseudepigrapha passages, which Soren added during this run: they appear only with no
  Type chosen, and were not looked at.
- The Mermaid diagram in `.docs/ARCH_DIAGRAMS.md` was not rendered.
