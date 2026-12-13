---
name: blast-radius
description: "Turn a finished change's evidence folder into one interactive HTML page, the blast radius report, so a reviewer can judge the change without reading code: how far it reaches, in four rings, what breaks if each ring is wrong, and what proof exists for each part. Use after the final report of implement-plan, after prove-work on any change with an evidence folder, before asking someone to review or sign off a branch, and whenever the user asks for a blast radius, a reviewer page, a risk map, or how far a change reaches."
---

The blast radius report is one page a reviewer opens from disk. It shows four nested rings, from the new code in the middle out to what lies outside the code, lists the areas the change left alone, and for each ring says what changed, who feels it if it is wrong, what proof exists, and one check a person can do by hand in a minute.

The page is built in three parts, and each part has one job:

1. **`collect`** gathers facts: what git says changed and what the evidence folder holds. It judges nothing.
2. **You** judge: which ring each part really belongs in, what each ring means in plain words, and which evidence backs which claim. You write `report.json`.
3. **`render`** checks `report.json` against the facts and fills the fixed template. It refuses a report that rounds anything up, so you never hand-write HTML and every report looks the same.

## When to run it

Run it once a change is finished and its evidence is written: after `implement-plan`'s final report, or after `prove-work` on a change of your own. It reads the evidence; it does not make any. Run it again whenever the evidence changes, so the page never describes an older state.

## The rings

Each file the change touched lands in exactly one ring. `collect` proposes a ring for every file; you confirm it or move the file, with a reason.

| Ring | Name              | What goes in it                                                                                                                                                          |
| ---- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | New code          | Files the change added. Also an edited entry file (an `index.ts` barrel) that only adds exports for the new code: nothing that used it before behaves differently.       |
| 2    | Existing features | Edited files that existing features already use. If the change moved something existing code relies on (a port, a type, a helper), the features that use it are here.    |
| 3    | Every screen      | Edited files in the frame every page shares: the shell, the routes, the app root, shared providers, `packages/lib`. A mistake here shows on every screen.                |
| 4    | Outside the code  | Dependencies and protected files: any `package.json`, the lockfile, the workspace file (with each dependency added or changed, by name), and anything CODEOWNERS covers. |

How `collect` proposes, in order: a dependency file or a file CODEOWNERS covers goes to ring 4; an added file to ring 1; an entry file whose diff only adds whole `export` statements to ring 1; any other edited file to its area's ring from `areas.json`. Move a file when the proposal is wrong for this change, for example:

- An entry file that also removes or renames an export: whatever imported the old name is affected, so it belongs in ring 2 (`collect` already leaves it there).
- A new file that only wires new code into the app root (a new provider mounted in `App.tsx`) stays in ring 1; the edit to `App.tsx` is what puts ring 3 in play.
- A test helper edited for the new feature only (a new option with a default that keeps old tests the same) can move to ring 1, if the old tests prove nothing else changed.

Do not move a file inward to make the page look calmer. When in doubt, leave it where it reaches further.

## Steps

1. **Find the change.** You need the base, the head and the evidence folder. For a branch still open: base `main`, head the branch, evidence `.verification/<branch>` (slashes turned into `-`). For a branch already merged, use the merge commit's parents: base `<merge>^1`, head `<merge>^2`, and pass `--branch` with the branch's name.

2. **Collect the facts**, from the repo root:

   ```sh
   node .agents/skills/blast-radius/scripts/collect.mjs --base main --head <branch> --branch <branch>
   ```

   For a merged branch, name the merge commit's parents and the evidence folder:

   ```sh
   node .agents/skills/blast-radius/scripts/collect.mjs --base '<merge>^1' --head '<merge>^2' \
     --branch <branch> --evidence .verification/<branch with slashes turned into ->
   ```

   It writes `facts.json` into the evidence folder and prints any file in no area. If it prints any, add a glob for each to `areas.json` (see [Editing areas.json](#editing-areasjson)) and run it again. _Done when_ it prints no unmatched files.

3. **Read what the change says about itself.** Read `facts.json` first. Then extract the evidence archive into a scratch folder (`tar -xJf <evidence>/evidence.tar.xz -C <scratch>`) and read the change's `REPORT.md` if it has one, every `SUMMARY.md` (their "Claims and evidence" tables are where claims come from), `ACCEPTANCE.md` if there is one, the top-level `MANUAL_TEST_STEPS.md`, and any log of the manual steps being run (often the strongest proof that something was Seen). Each "Unverified" or "Not covered" list in a summary or report is a source of Not checked claims too. Open every screenshot you show or cite: you caption it or lean on it, so you must know what it shows.

4. **Write `report.json`** in the evidence folder, matching [`report.schema.json`](report.schema.json). See [Writing report.json](#writing-reportjson).

5. **Render**:

   ```sh
   node .agents/skills/blast-radius/scripts/render.mjs --evidence .verification/<branch>
   ```

   It writes `blast-radius.html` next to `report.json`, or lists every problem and writes nothing. Fix each problem in `report.json` (never by weakening a claim's honesty to get past it) and render again. _Done when_ it prints the headline, such as `Reaches 4 rings · 2 need a look from you`.

6. **Look at the page.** Open `blast-radius.html` in a browser straight from disk. Click every ring and every zoom button, and read each panel as the reviewer will: is every sentence plain, true and backed by the row's evidence? Narrow the window to phone width and check the columns stack. _Done when_ you have read every panel.

7. **Pack the evidence** as the repo asks (`scripts/pack-evidence.sh .verification/<branch>`). `blast-radius.html` stays loose next to the screenshots it shows; `facts.json` and `report.json` go into the archive with the other logs.

## Writing report.json

The page is only as honest as this file. `render` enforces the rules it can; the rest is on you.

- **`title`**: what the change does, in plain words ("Chat, the Assistant screen and its Markdown replies").
- **`checkedBy`**: who checked the work, as the evidence shows it ("A fresh reviewer for each of the 7 pieces, and the orchestrator, who re-ran every check"). If nobody but the builder checked it, say so.
- **`moves`**: each file you put in a different ring from `collect`'s proposal, with the reason in words a reviewer understands. Leave proposals you agree with alone.
- **`rings`**: one entry for each ring that has files, with:
  - `summary`: what changed in this ring, in two or three plain sentences. Name the areas, not the files.
  - `ifWrong`: one sentence on who feels it if this ring is wrong, and how ("Anyone using Notes: a note could save with no date.").
  - `check`: one concrete thing a person can do by hand in about a minute, with what they should see. Prefer the check that covers the riskiest claim in the ring.
  - `screenshots`: loose images from the evidence folder that show this ring working, each with a caption that says what it shows. None is fine.
- **`claims`**: every claim the change makes, each linked to one ring. Take them from the change's own claim tables and acceptance criteria, then add one for each "Not covered" item. Each claim has a `status` and the `evidence` paths behind it (paths inside the evidence folder, as `facts.json` lists them in `evidence.files`):

  | Status      | Use it when                                                                                                                                                                                                                                 | Evidence |
  | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
  | Seen        | Someone ran the real thing and the evidence shows it working: a screenshot, a recording, a manual run's log of PASS lines.                                                                                                                  | Required |
  | Tests only  | Automated tests cover it and a check log shows them passing, but nobody watched it run. Cite the red-test record too when one shows the test failing on a planted bug; when none does, say so in the sentence ("no test was seen failing"). | Required |
  | Needs you   | Only a person can judge it (does it look right, is the wording right); the evidence is what they should look at.                                                                                                                            | Required |
  | Not checked | Nothing in the evidence folder proves it. This includes a changed file no evidence mentions, such as edited agent rules or docs that only a person reading them could check.                                                                | Optional |

  Each item in `facts.json`'s `evidence.notCovered` must appear as a **Not checked** claim whose `notCovered` field is that item's index, even when its text says tests cover it: the change itself said a person did not check it, so the page says so too. If you want to credit the tests, add a separate Tests only claim.

- **`attacks`**: leave it out unless `facts.json` lists attack evidence in `evidence.attacks`. With none, the page says the attack log has not been run. Never invent an entry.

Rules that keep the page honest:

- **Never round up.** A claim is only as strong as its weakest proof. A screenshot of the happy path does not make the failure path Seen.
- **Every row points at a real evidence file or is Not checked.** A summary's claim table that cites a file the folder does not have is Not checked.
- **Plain sentences, no code.** No file names, function names or backticks in the words on the page (`render` refuses backticks). Say "the part that saves notes", not "`createNote`". File paths belong only in `evidence`, which the page prints as small source notes, and in the file lists `render` builds itself.
- **Numbers come from `facts.json`.** The checks panel, the counts of reviews and rounds, the files and the untouched areas are read from the facts by `render`; do not repeat them in your words where they could drift. When a log has no exit code, the checks panel says "Not recorded": leave it so. If another log shows the same run passing, make that a claim with its own evidence.
- **Read your own sentences against their evidence.** `render` checks that evidence exists, not that it says what your sentence says. A test that checks an attribute does not prove a screen reader announces it.

## What the page shows

- **Header**: the title, the branch, who built it (git authors and sign-off lines), the verdict from the change's own `REPORT.md` ("Done", "Done, with gaps" or "Not done"; "No verdict" when there is no report), the headline, and two buttons, "Approve and sign" and "Request changes", which do nothing yet.
- **Left**: the four rings, outermost first, each a button with its file count and how many rows need a look; the untouched areas as chips; and the zoom buttons.
- **Right**: the panel for whatever was tapped. It opens on the riskiest ring with a gap: the outermost edited ring (2 to 4) with a Not checked row, else the outermost ring with any Not checked or Needs you row, else the outermost ring with files.
- **Zoom panels**: Checks (the final and baseline checks, the reviews, the red-test records and each piece's checks, read from the logs), All claims, Attack log, and Sign-off (built by, checked by, and the owner CODEOWNERS names for the protected files touched).

## Editing areas.json

[`areas.json`](areas.json) maps paths to the plain-English areas the page names. It is the only part of this skill that knows this repo's layout; to use the skill in another repo, rewrite it.

```json
{
  "ignore": [".verification/**"],
  "outside": ["**/package.json", "pnpm-lock.yaml"],
  "codeowners": ".github/CODEOWNERS",
  "areas": [
    {
      "name": "App frame",
      "ring": 3,
      "globs": ["src/shell/**", "src/App.tsx"]
    },
    { "name": "Billing", "ring": 2, "globs": ["src/billing/**"] }
  ]
}
```

- **`areas`**: each has a `name` the page shows (say it the way a user would: "Sign-in", not "oidc"), the `ring` an edited file in it defaults to (2 for a feature, 3 for the shared frame, 4 for tooling and rules), and `globs`. The **first** area whose globs match a file wins, so list narrow areas before broad ones.
- **Globs** are paths from the repo root. `*` matches within one folder, `**` across folders, and `**/name` matches `name` at any depth, the root included.
- **`ignore`**: paths left off the page entirely, such as the evidence folders themselves.
- **`outside`**: dependency files. Any match goes to ring 4, whatever its area.
- **`codeowners`**: the CODEOWNERS file. Any file it covers goes to ring 4, and its owners show on the Sign-off panel. Remove the field if the repo has none.

Every area the change does not touch shows as an untouched chip, so keep areas meaningful to a reviewer: a dozen named areas beat a hundred folders. When `collect` reports a file in no area, add it to the area a reviewer would expect, or make a new area if none fits.

## Files

- [`scripts/collect.mjs`](scripts/collect.mjs), [`scripts/render.mjs`](scripts/render.mjs): the two commands. Node only, no dependencies. Their tests run with `node --test '.agents/skills/blast-radius/scripts/*.test.mjs'`.
- [`report.schema.json`](report.schema.json): the shape of `report.json`.
- [`template.html`](template.html): the page. Change it only to change every report; never edit a rendered copy.
- [`areas.json`](areas.json): this repo's areas.
