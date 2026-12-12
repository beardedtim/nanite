# Criteria: docs

## A17: The docs say what was built — PASS

Checks run from the repo root; full output in `criteria-checks.log`.

- `grep -n "Manifest" .docs/GLOSSARY.md .docs/ARCHITECTURE.md .docs/adr/0005-*.md` → exit 0; matches
  in all three (GLOSSARY.md:23, :28; ARCHITECTURE.md:398; ADR 0005 lines 1, 3, 5, 7, 21, 28).
  Rerun after fix round 1; output in `criteria-checks.log`.
- `grep -n "httpManifestApi" packages/adapters/AGENTS.md` → exit 0; lines 9 and 17.
- `grep -n "routeOwners" .docs/TESTING.md` → exit 0; lines 81, 88, 106.
- GLOSSARY has **Section** with an _Avoid_ line: `grep -n -A2 "^\*\*Section\*\*:" .docs/GLOSSARY.md`
  → line 27 `**Section**:`, line 29 `_Avoid_: Module, app, area`. (**Manifest** at 23 has
  `_Avoid_: Config, bootstrap, profile` at 25.)
- ADR 0005's Consequences name the focus loss on the header remount (line 25: "The header remounts
  … So keyboard focus returns to the start of the page.") and that `pnpm dev` needs the API running
  (line 26: "`pnpm dev` alone no longer reaches a Section. It needs the API running too: the compose
  stack (`services/api/compose.yaml`) and `pnpm dev:api`.").

## Check command

- Before fix round 1: `pnpm fmt`, then `pnpm code-check` → `exit=0`, no warnings (`check.log`).
- After fix round 1: `pnpm fmt`, then `pnpm check:fmt` → `exit=0` (`check-fmt.log`). The full
  `pnpm code-check` was not rerun, on the coordinator's instruction (the web-shells worktree was
  running browser tests); the coordinator runs it. Only Markdown changed in fix round 1.
