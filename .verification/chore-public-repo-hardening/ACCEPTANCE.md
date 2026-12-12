# Acceptance: public-repo-hardening

Plan: `.scratch/public-repo-hardening/PLAN.md`, revision 4. The plan is implemented when every row
passes on the final commit. A1–A14 keep the plan's **Done when** wording; A15–A17 cover
requirements in the plan's Design that Done when does not check on its own.

| Id  | Plan section | Behaviour | Check |
| --- | ------------ | --------- | ----- |
| A1 | Done when 1; Design › Action pins | Every non-local action is pinned to the right SHA with a version comment. | `grep -rnE --include='*.yml' --include='*.yaml' "uses:" .github \| grep -vE 'uses: (\./\|\$/)\|@[0-9a-f]{40} # v[0-9]'` (single quotes, so `\$` stays a literal `$`) → no output (widened to accept `$/`, see Deviations). `grep -rn "uses: \./" .github/workflows .github/actions` → no output, and the 7 setup uses read `$/.github/actions/setup`. Each of `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1`, `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0`, `actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 # v6.1.0`, `pnpm/action-setup@73e46992e05b19abd31f2f3c20e0e7370d762115 # v6.1.1`, `zizmorcore/zizmor-action@1b4550e929643b8b26a62303c6bd64814271a4f1 # v0.9.2` appears (`grep -rF`), and `grep -rhoE "(actions/(checkout\|setup-node\|cache)\|pnpm/action-setup\|zizmorcore/zizmor-action)@[^ ]+" .github --include='*.yml' --include='*.yaml' \| sort -u` → exactly those five refs. |
| A2 | Done when 2 | The pin check passes on the repo. | `pnpm check:actions` → exit 0, no output from the script. |
| A3 | Done when 3 | The pin check catches a tag pin. | Copy `.github` to a scratch dir, change one `actions/checkout@<sha>` to `actions/checkout@v7`, run `node .github/scripts/check-action-pins.mjs <scratch dir>` → exit 1; stderr names that file and line with `"actions/checkout@v7" is not pinned to a full commit SHA`, then `1 action reference(s) not pinned to a commit SHA.` |
| A4 | Done when 4 | The pin check catches short SHAs, branch refs and reusable-workflow refs, and passes local paths and quoted SHA pins, skipping full-line comments. | Scratch YAML with `uses: actions/checkout@3d3c42e`, `uses: actions/checkout@main`, `uses: org/repo/.github/workflows/x.yml@v1`, `uses: ./local`, `uses: $/local`, `uses: "actions/cache@55cc…52a9"`, and `# - uses: actions/checkout@v1` → exit 1, exactly 3 error lines (the first three), summary `3 action reference(s) not pinned to a commit SHA.` |
| A5 | Done when 5 | The pin check refuses a missing directory. | `node .github/scripts/check-action-pins.mjs /nonexistent` → exit 1, stderr `No workflow files found under /nonexistent.` (Also: an existing dir with no YAML → same message, per Design.) |
| A6 | Done when 6 | `code-check` runs the pin check. | Apply A3's tag pin to the real `ci.yml`, run `pnpm code-check` → non-zero exit with the pin error in the output; revert and confirm with `cmp`. |
| A7 | Done when 7; Design › CI jobs | CI wires both new jobs into the gate, and every checkout drops credentials. | `grep -n "needs:" .github/workflows/ci.yml` → gate line lists `actions`, `zizmor` and the six existing jobs; `grep -c "persist-credentials: false"` = `grep -c "actions/checkout@"` in `ci.yml`. |
| A8 | Done when 8 | zizmor 1.33.1 finds nothing, offline. | `uvx zizmor@1.33.1 --offline .` → exit 0, `No findings to report`; `-v` shows `ci.yml`, `setup/action.yml` and `dependabot.yml` collected. |
| A9 | Done when 9 | Dependabot covers both ecosystems with a 7-day cooldown. | `grep -nE` on `.github/dependabot.yml`: `package-ecosystem: github-actions` ×1, `package-ecosystem: npm` ×1, `/.github/actions/*`, `default-days: 7` ×2, groups `actions` and `npm-minor-and-patch`; A8 collected it with no `dependabot-*` finding. |
| A10 | Done when 10 | pnpm's minimum release age is set and installs still work. | `grep -n minimumReleaseAge pnpm-workspace.yaml` → `minimumReleaseAge: 10080`; `pnpm install --frozen-lockfile` → exit 0; `git diff --stat pnpm-lock.yaml` → empty. |
| A11 | Done when 11 | CODEOWNERS covers the lockfile, every `package.json` and `SECURITY.md`. | In `.github/CODEOWNERS`: `^package\.json +@beardedtim$`, `^/pnpm-lock\.yaml +@beardedtim$`, `^/SECURITY\.md +@beardedtim$` each match one line; `^/package\.json` matches none; last non-comment, non-blank line starts with `/.github/CODEOWNERS`. |
| A12 | Done when 12; Design › SECURITY.md | `SECURITY.md` links private reporting and has no email; covers supported versions, how to report, what to expect, scope. | `grep -c "security/advisories/new" SECURITY.md` ≥ 1; email regex → no output; read the file for the four sections. |
| A13 | Done when 13 | On the pushed PR the new checks and `gate` are green; Dependabot shows no config error after merge. | Owner, on GitHub. The sandbox cannot push. Expected UNVERIFIED here. |
| A14 | Done when 14 | Format clean; code-check and test:slow pass with no new warnings. | `pnpm fmt` → `git status` unchanged; `pnpm code-check` → exit 0, no warnings; `pnpm test:slow` → exit 0. |
| A15 | Design › pin check, package.json, biome | Script uses Node built-ins only, opens with a why-comment, `check:actions` script exists, `code-check` order is fmt, lint, deps, types, actions, test; Biome override includes `.github/scripts/**/*.mjs`. | Read `package.json`, `biome.jsonc`, script imports (`grep -n "^import"`). |
| A16 | Design › CI jobs, CODING_WORKFLOW.md, pnpm-workspace, dependabot comments | `actions` job shape (name, checkout + setup + `pnpm check:actions`, 10 min); `zizmor` job (name, checkout only, `advanced-security: false`, `annotations: true`, 10 min); `ci.yml` header sentence about zizmor; `CODING_WORKFLOW.md` exception sentence; `minimumReleaseAge` comment with `minimumReleaseAgeExclude`; dependabot top comment. | Read each file and compare with the plan's Design. |
| A17 | Scope; Out of scope | Nothing outside the plan changed: no dependency version changes, no other files. | `git diff --stat main...HEAD` lists only planned files plus evidence; `git diff main...HEAD -- pnpm-lock.yaml` empty. |

## Deviations

- **Local actions use `$/` instead of `./`** (owner's answer, asked mid-run). zizmor 1.33.1 reports
  `self-repository` on every `uses: ./.github/actions/setup`; the plan did not predict it. The fix
  replaces each with `uses: $/.github/actions/setup`, the pin check treats both `./` and `$/` as
  local, A1's grep accepts `$/`, and A4 gains a passing `uses: $/local` case. Plan Design line "Local
  `./.github/actions/setup` is unchanged" is superseded.
