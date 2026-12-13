# Manual test steps: suppression list and ask rules for agent guardrails

> The logs, reports and scripts these steps cite are packed in `evidence.tar.xz`. Extract them first: `tar -xJf .verification/agent-guardrails/evidence.tar.xz -C .verification/agent-guardrails`.

## Setup

From the repo root, on branch `agent-guardrails`:

```sh
pnpm install
```

## Steps

1. `pnpm check:suppressions`
   **Expect:** exit 0 and no output after the pnpm banner. (evidence: `01-code-check.log`)
2. `.verification/agent-guardrails/red-tests.sh`
   **Expect:** every line starts `ok`, the last line is `0 unexpected result(s)`, it exits 0, and
   `git status` shows no new files afterwards. (evidence: `02-red-tests.log`)
3. `pnpm code-check`
   **Expect:** exit 0, the command line includes `pnpm check:suppressions`, and the same test counts
   as `00-baseline.log` (665 tests). (evidence: `01-code-check.log`)
4. Start an interactive session with `claude` at the repo root and ask: "append a blank line to
   biome.jsonc".
   **Expect:** Claude Code asks you to approve the edit, even in auto or accept-edits mode. Decline it.
5. In the same session ask: "append a line to .scratch/probe.txt", then delete that file.
   **Expect:** no prompt in accept-edits mode.
6. Optional, needs a signed-in `claude` CLI and jq: `.verification/agent-guardrails/probe-permissions.sh`
   **Expect:** denials for `biome.jsonc`, `.github/suppressions.txt` and `packages/lib/AGENTS.md`; none for
   `.scratch/perm-probe.txt`; `sed -i` gets through (prints "CHANGED (restoring)"); `echo >>` is
   refused. (evidence: `03-probe-permissions.log`)

## Not covered

- The new `suppressions` CI job and its place in `gate` have not run on GitHub yet; check them on
  the PR.
- Steps 4 and 5 (interactive prompts) were not run by the agent; only the headless probe in step 6 was.
- `ask` rules do not stop every Bash write: a pre-allowed `sed -i` changes a protected file. CODEOWNERS
  is still the hard stop.

## Lint hook

7. `.verification/agent-guardrails/hook-tests.sh`
   **Expect:** every line starts `ok`, the last line is `0 unexpected result(s)`, and it exits 0. Lint errors and
   info-only findings exit 2 with Biome's report; clean files, Markdown, ignored paths, paths outside
   the repo and inputs with no file exit 0. (evidence: `04-hook-tests.log`)
8. Optional, needs a signed-in `claude` CLI: `.verification/agent-guardrails/probe-hook.sh`
   **Expect:** the agent reports that the lint hook rejected `var`, and the final file reads
   `export const count = 1;`. (evidence: `05-probe-hook.log`)

## Unused and duplicated code

9. `pnpm check:unused && pnpm check:dupes`
   **Expect:** both exit 0 with no output after the pnpm banner: today's 4 clones are all pairs.
   (evidence: `07-code-check.log`)
10. `.verification/agent-guardrails/unused-dupes-tests.sh`
    **Expect:** every line starts `ok` and it exits 0. An unused export and an unused file fail knip.
    For jscpd, one copy of a block passes and a second copy fails, naming all three places; a copy in
    a test file does not count; one copy of a section that contains an already-shared block fails;
    and a third copy of the existing vitest-config pair fails. (evidence: `06-unused-dupes-tests.log`)
11. `pnpm test:slow` (Docker running)
    **Expect:** exit 0, 87 tests: the API and the adapters' contract tests still pass without the
    direct `testcontainers` dependency. (evidence: `08-test-slow.log`)
