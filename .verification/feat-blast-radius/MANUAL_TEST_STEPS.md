# Manual test steps: the blast-radius skill

The `blast-radius` skill turns a change's evidence folder into one page, `blast-radius.html`. These
steps rebuild that page for the already-merged `feat/chat` change and check it by hand.

## Setup

```sh
git switch feat/blast-radius
pnpm install
pnpm --filter @nanite/app-web exec playwright install chromium   # only for step 6
```

No services are needed: the page opens straight from disk.

## Steps

1. Collect the facts for `feat/chat` (merged in `d0328b7`, so its base and head are that commit's
   parents):

   ```sh
   node .agents/skills/blast-radius/scripts/collect.mjs --base 'd0328b7^1' --head 'd0328b7^2' \
     --branch feat/chat --evidence .verification/feat-chat --out "$(mktemp -d)/facts.json"
   ```

   **Expect:** one line, `…/facts.json: 83 file(s), 9 untouched area(s), 85 evidence file(s)`, and
   no "In no area" list. (evidence: `collect-feat-chat.log`)

2. Render the page from the committed report, into a scratch folder so nothing tracked changes:

   ```sh
   tmp=$(mktemp -d) && tar -xJf .verification/feat-chat/evidence.tar.xz -C "$tmp" facts.json report.json &&
     node .agents/skills/blast-radius/scripts/render.mjs --evidence .verification/feat-chat \
       --facts "$tmp/facts.json" --report "$tmp/report.json" --out "$tmp/blast-radius.html" &&
     cmp "$tmp/blast-radius.html" .verification/feat-chat/blast-radius.html && echo identical
   ```

   **Expect:** the headline, `Reaches 4 rings · 4 need a look from you`, then `identical`: the
   committed page is exactly what the committed report renders to. (evidence: `render-feat-chat.log`)

3. Open `.verification/feat-chat/blast-radius.html` in a browser by double-clicking it (a
   `file://` URL, no server).
   **Expect:** a white page headed "Chat: the Assistant screen, a scripted Assistant that echoes
   back, and Markdown replies", a grey "No verdict: the change has no report" pill (feat/chat
   predates the report step), the headline above, and four nested boxes with "Outside the code"
   outlined in blue and its panel open on the right: it is the outermost edited ring with a Not
   checked row. (evidence: `01-opens-on-ring-4.png`)

4. Click each ring's name, then the innermost green box.
   **Expect:** the right panel switches each time, and the clicked ring gets the blue outline.
   "Existing features" lists Notes and says the clock and ID ports moved; "Outside the code" lists
   react-markdown and remark-gfm; "Every screen" lists the App frame (shell, routes, app root).
   (evidence: `02-ring-1-new-code.png`, `03-ring-2-existing-features.png`,
   `04-ring-3-every-screen.png`, `01-opens-on-ring-4.png`)

5. Click **Checks**, **All claims**, **Attack log** and **Sign-off** under the rings.
   **Expect:** Checks says the final full check passed with exit code 0, and "7 pieces of work,
   15 reviews, 8 sent back; every piece was approved in the end". All claims shows each of the five
   "Not covered" items from feat/chat's manual steps as **Not checked**. Attack log says "Not run
   yet". Sign-off names who built it, who checked it, and @beardedtim as owner. (evidence:
   `05-checks.png`, `06-all-claims.png`, `07-attack-log.png`, `08-sign-off.png`)

6. Narrow the window to phone width (DevTools device toolbar, 390 wide), or run the recorded check:

   ```sh
   cd apps/web && node --input-type=module < ../../.verification/feat-blast-radius/record.mjs
   ```

   **Expect:** the panel sits below the rings, nothing scrolls sideways, and tapping a ring still
   switches the panel. The script ends with `ALL PASS`. (evidence: `record.log`,
   `09-phone-width.png`, `10-phone-after-tapping-new-code.png`)

7. Run the new tests: `pnpm test:scripts`.
   **Expect:** `ℹ pass 39`, `ℹ fail 0`. To see each test fail on a planted bug and the file
   restored byte for byte, run `bash .verification/feat-blast-radius/red-tests.sh`: 19 `RED` lines
   and `failures=0`. (evidence: `red-tests.log`) (evidence: `final-code-check.log`)

## Not covered

- Browsers other than Chromium: the page uses plain DOM and CSS grid, but only Chromium was run.
- Opening the page with no network: the IBM Plex fonts come from Google Fonts and fall back to
  system fonts; the fallback look was not checked.
- A change that has a `REPORT.md`, so a verdict pill other than "No verdict": tested in code only
  (collect reads the verdict line), never seen on a page.
- The new step 9 of `implement-plan` has not run inside a real `implement-plan` run yet.
- `areas.json` for another repo: the instructions were followed by one agent on this repo only.
