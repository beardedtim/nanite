---
name: sandbox-plan
description: "Run implement-plan or run-plan in a fresh Docker sandbox (sbx) cloned from the latest origin main, then bring its branches back. Use whenever a plan is to be implemented or run in this repo and NANITE_SANDBOX is not 1, including when /implement-plan or /run-plan was typed directly."
---

Plans are built in a sandbox, never in the host checkout. The sandbox is declared in [`.agents/sandbox/sbxenv.yaml`](../../sandbox/sbxenv.yaml), and its toolchain (pnpm, Node managed by pnpm, Playwright Chromium) comes from the kit in [`.agents/sandbox/nanite-dev/`](../../sandbox/nanite-dev/). Versions are read from the repo at launch.

If `NANITE_SANDBOX` is `1`, you are already inside the sandbox: run the plan skill itself and ignore this skill.

## Steps

1. **Get the skill and the plan path.** The skill is `implement-plan` or `run-plan` (any skill in `.claude/skills` works). Ask for the plan path if there is none.
2. **Launch** from the repo root, in the background, since a run can take hours:

   ```sh
   .agents/sandbox/run.sh <skill> <plan-path>
   ```

   It starts from `origin/main` as fetched at launch. Pass `--base <ref>` to start from another branch or commit. A plan that is not committed there is copied in. If the user wants to watch or steer the run, they need their own terminal: tell them to run `! .agents/sandbox/run.sh --attach <skill> <plan-path>`.
3. **While it runs,** the agent's stream-json log is at `.scratch/sandbox-runs/<sandbox>.log`. Read it only when asked or when the run ends.
4. **When it ends,** `run.sh` has already run `pnpm code-check` and `pnpm test:slow` on the sandbox's final commit and printed PASS or FAIL for each (output in `<sandbox>.checks.log`). Report:
   - the sandbox name, and the branches fetched under `sandbox-<name>/`;
   - both check results, with the failing output if either failed;
   - the run's verdict from its `REPORT.md` (`git show sandbox-<name>/<branch>:<path>`), in a few plain sentences. The sandbox's verification is a claim until it is re-checked on the host.
5. **Leave the rest to the user:** do not merge, push or remove the sandbox unless asked. `sbx rm --force <name>` removes it. Fetched branches stay under `refs/sandboxes/<name>/`.

## What the sandbox has

- A private clone of this repo. Its commits use the agent identity set in `sbxenv.yaml`. It has no GitHub credentials, so it cannot push; work comes back only through the `sandbox-<name>` remote.
- Its own Docker daemon, so `pnpm test:slow` and anything else that needs a database runs inside, never against the host's Docker.
- Only the skills committed to this repo. `skills: off` keeps the host's global skills out. To change what the sandbox can use, change `.agents/skills/` and merge it.
