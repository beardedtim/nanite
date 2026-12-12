# The plan sandbox is now a script you run, not something agents launch

**Done, with one gap.** Agents no longer get any instruction about the sandbox: the skill and
the `AGENTS.md` rule are gone. The launcher now lives at `scripts/sandbox/run.sh` and has one
mode, the interactive Claude session you liked from `--attach`. It refuses to start without a
terminal. The gap: I could not run a real sandbox session end to end, because only you can.
Please try it once (see below).

## What changed

- `scripts/sandbox/run.sh <plan>` opens the sandbox session already running
  `/implement-plan <plan>`, as `--attach` did before. When you quit, it checks the sandbox's
  last commit and fetches its branches, the same as before.
- `scripts/sandbox/run.sh --finish <sandbox>` still checks and fetches a sandbox you detached
  from.
- `--attach` is gone (it now prints the usage text), and so are the background run and its log
  file.
- Started without a terminal, it prints `run.sh is interactive: run it from your own terminal`
  and stops (exit code 2) before it fetches or creates anything.
- `AGENTS.md` no longer mentions the sandbox. The `sandbox-plan` skill is deleted, and
  `NANITE_SANDBOX` is no longer set inside the sandbox.
- Prettier skips `scripts/`, and `scripts/` needs your review in CODEOWNERS, as the launcher
  did under `.agents/`.

## How I know it works

- **The skill and the rule are gone.** The skill folder and its link no longer exist, and a
  search of `AGENTS.md` for "sandbox" finds nothing. A search of every tracked file outside the
  evidence folder for the old path, the skill's name, `NANITE_SANDBOX`, `--attach` or
  `stream-json` finds nothing either. **Works.**
- **The files moved with their history.** Exactly the four files are under `scripts/sandbox/`,
  and nothing is left in `.agents/sandbox`. `git log --follow` on `run.sh` still reaches the
  commits that first added it. The two kit files moved unchanged (0 lines changed). **Works.**
- **The usage shows only the two forms.** Running `scripts/sandbox/run.sh` with no arguments
  prints `scripts/sandbox/run.sh [--base <ref>] <plan-path>` and
  `scripts/sandbox/run.sh --finish <sandbox>`, with no `--attach`, and exits 2. `--attach x`
  prints the usage and exits 2. **Works.**
- **No terminal, no sandbox.** `scripts/sandbox/run.sh AGENTS.md </dev/null` printed
  `run.sh is interactive: run it from your own terminal` and exited 2, and the sandbox list
  was the same before and after. It also refuses when only its output is piped. Given a real
  terminal, it goes on to the next step: with a plan that does not exist it printed
  `plan not found`. **Works.**
- **The check notices if the guard breaks.** I removed the guard on purpose. The same command
  then printed `plan not found` instead of the refusal. I put the file back byte for byte.
  **Works.**
- **The sandbox's config keeps its paths.** `sbxenv.yaml` still points at the repo (`../..`)
  and at the kit (`./nanite-dev`). Both are relative to the file itself, at the same folder
  depth as before. **Works, as far as reading it goes.** Only a real launch proves it (below).
- **A real interactive run.** **Not checked:** the script refuses to start without a person at
  a terminal, by design.

I ran all of this myself on the final version. The project's own checks (formatting, linting,
dependency rules, types and all fast tests) pass: 587 tests before, 587 now, no warnings. The
formatter changed nothing.

## What you should check yourself

1. From your own terminal, with `sbx`: `scripts/sandbox/run.sh <some plan under .scratch/>`.
   You should see `sandbox nanite-plan-…: implement-plan on origin/main (…)`, then a Claude
   session in the sandbox that has already started `/implement-plan <your plan>`. Check that
   the session's workspace is this repo. If it is not, the `../..` path is being read from your
   current folder rather than the file's. The plan says to report that and change nothing else.
2. Quit the session. You should see `PASS`/`FAIL` for `pnpm code-check` and `pnpm test:slow`,
   then `Branches from nanite-plan-…:`.
3. Remove the test sandbox with `sbx rm --force <name>`.

## Choices I made for you

- **Piping is refused too.** Both input and output must be a terminal, so
  `run.sh plan.md | tee run.log` and Claude Code's `! run.sh …` prefix are refused. The old
  skill told you to use that prefix; now you run it in your own terminal.
- **Built here, not in the sandbox.** `AGENTS.md` on `main` still sent this build through the
  sandbox. You asked me to build it in this checkout instead, so I stopped the launch I had
  started and removed the half-created sandbox.
- **`pnpm test:slow` was not run.** No service or adapter changed. The workflow doc only asks
  for it on those changes, and CI runs it on every pull request anyway.

## How it went

Built directly, as one piece, since it is a few small edits. The move went in its own commit
first, so git follows the files' history. An independent reviewer reran every check and passed
it. It raised three small points: one CODEOWNERS line was a space short of the others, and two
pieces of evidence were worded loosely. I fixed all three, and the reviewer passed it again.
My own check script had one bug along the way: it reported a refused launch as exit 0,
because the shell it used did not keep the exit code of a piped command. I fixed the
script, and the launcher's behaviour was right all along.

## Left for later

None.

## Things I could not prove

- That a real launch from `scripts/sandbox/` opens the session on this repo and prints the
  check results when you quit. It needs you at a terminal with `sbx`: step 1 above.
- `--finish` on a real finished sandbox. Its only change is how it names the checks log, which
  is still `.scratch/sandbox-runs/<sandbox>.checks.log`.

## Where the proof is

- Branch `sandbox-user-script`. Code is final at `6aeb23c`. Evidence:
  `.verification/sandbox-user-script/`.
- Criteria and checks: `ACCEPTANCE.md`. Run log: `LOG.md`. Review: `REVIEW-1.md` (round 2 is
  in `LOG.md`).
- Final run on `6aeb23c`, in `final/`: `criteria.log` (A1–A11, A14, A15, from
  `criteria.sh`), `red-tests.log` (from `red-tests.sh`), `manual-steps.log`, `check.log`
  (A13, 587 tests, exit 0), `a17-renames.log` and `a17-files.log` (A17).
- Baseline: `00-baseline.log`. Manual steps: `MANUAL_TEST_STEPS.md`. A12 (your interactive
  run) is UNVERIFIED.
