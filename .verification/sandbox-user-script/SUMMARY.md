# Summary: the plan sandbox is a script the user runs

## Files changed

- `.agents/sandbox/` → `scripts/sandbox/` (`git mv`, its own commit).
- `scripts/sandbox/run.sh`: one launch mode, the interactive session. `--attach`, the
  headless `claude -p` run, its stream-json log and `log_path` are gone. A launch without a
  terminal on stdin and stdout exits 2 right after the argument-count check. The header and
  `usage()` range (`2,12p`) are updated.
- `scripts/sandbox/sbxenv.yaml`: no `NANITE_SANDBOX`; line 1 reworded.
- `AGENTS.md`: the sandbox paragraph is gone.
- `.agents/skills/sandbox-plan/` and `.claude/skills/sandbox-plan`: deleted.
- `.prettierignore`: ignores `scripts/`, ends with a newline.
- `.github/CODEOWNERS`: `/scripts/` needs owner review.

## Claims

| Claim | Evidence |
| ----- | -------- |
| Every criterion A1–A11, A14, A15 passes | `criteria.log` |
| The guard check goes red without the guard | `red-tests.log` |
| Comments and wording match the plan (sbxenv.yaml line 1, AGENTS.md, .prettierignore, CODEOWNERS) (A16) | `git diff main...HEAD`, reviewed by hand and in `REVIEW-1.md` |
| Nothing outside the plan changed; `nanite-dev/` is moved unchanged (A17) | `git diff -M --stat main...HEAD` |
| Format clean, `code-check` exit 0, 587 tests as at baseline, no warnings | `check.log`, `00-baseline.log` |

## Deviations

- Built on the host, not in the sandbox, as the user asked.

## Unverified

- The interactive launch end to end (A12): only the owner can run it.
