# Orchestrator verification: docs

Run by the orchestrator in the node's worktree, 2026-12-12, after review round 3. Logs in `orchestrator/`.

- `pnpm check:fmt` → exit 0; `pnpm check:lint` → exit 0 (`orchestrator/check-fmt.log`, `check-lint.log`).
- Full `pnpm code-check` not run in the worktree: the web-shells worktree was running Vitest browser
  tests (port-23315 collision). The change is Markdown only; the full check runs on the feature branch
  after the merge and again in final verification.
- A17 greps → "Manifest" in GLOSSARY (23, 28), ARCHITECTURE (399), ADR 0005 (1, 3, 5, 7, 21, 28);
  "httpManifestApi" in adapters AGENTS.md (9, 17); "routeOwners" in TESTING (81, 88, 106); GLOSSARY
  Section `_Avoid_: Module, app, area`; ADR Consequences 25 (focus) and 26 (`pnpm dev` needs the API).
  PASS (app-file claims re-checked after web-shells merges).
- Layout lines and "Only routes, shells and screens may import the router." present; services/api
  AGENTS.md names routeOwners.ts; no `unusedOnPurpose` or `v0/hello` left in the docs (`orchestrator/steps.log`).
- Diff read in full: GLOSSARY, TESTING, ARCHITECTURE, adapters AGENTS.md, services/api AGENTS.md, ADR 0005.
  Claims about adapters, use-cases and the API match the merged code.
- Red tests: not applicable (docs only).
- Review: round 1 APPROVE + 6 nits (5 fixed, 1 rejected); round 2 APPROVE + 1 wording nit (fixed by
  orchestrator); round 3 APPROVE + 1 cosmetic rewrap nit, rejected (renders identically).
