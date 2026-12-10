# Review 2: prepare-message

VERDICT: APPROVE

Both round-1 findings are resolved. Only evidence files changed, and the code is the same one I
reviewed in round 1. I found nothing new.

## Round-1 findings

### should-fix (the `controllers` guard had no evidence): resolved

- **MANUAL step 4** now says what it checks: the Composer's `canSend`, and behind it the domain's
  `"replying"` refusal. It says the step does not reach `controllers.has(id)`, and that step 10
  does.
- **SUMMARY Unverified** lists the guard as checked by a probe only (`guard-probe.log`).
- **New step 10 (`run-guard-probe.sh`):** I ran it myself from the worktree. It printed
  `PROBE results=[true,false] userMessages=1 assistantReplyCalls=1`, `vitest exit=0` and
  `worktree outside .verification: unchanged (git status and checksums identical)`. The script
  exited 0.
- **The probe tests the guard:** `guard-probe.test.tsx` calls `store.send` twice in one click
  handler, so both run in the same tick. Its assistant never ends, so the first Reply stays in
  progress.
- **The break is recorded:** `guard-probe.log` shows that with the guard removed, the probe gets
  `[true,true]`, 2 User Messages and 2 Assistant calls, and fails, while
  `talking-to-the-assistant.test.tsx` still passes 6/6. The source was restored `cmp`-identical.
  This matches my round-1 probe.
- **It leaves no file behind:** `git status --short` and `ls apps/web/test` were identical before
  and after my run, and `zz-guard-probe.test.tsx` was gone. The copy is removed both by
  `trap … EXIT` and by an explicit `rm`. The guard-removed run in the log shows it is also removed
  when the test fails.
- **`code-check` does not pick up the probe:**
  - Biome excludes `!**/.verification` (`biome.jsonc:11`).
  - Prettier ignores `.verification/` (`.prettierignore`).
  - `apps/web/tsconfig.json` includes only `src`, `test` and `vite.config.ts`.
  - Vitest includes only `test/**` and `src/**`.
  - `timeout 300 pnpm code-check` exits **0** with no diagnostics. The test counts are unchanged:
    use-cases 128, app 33, components 34, adapters 65, widgets 39, features 60.

### nit (`03-blank-kept.png` could not show its claim): resolved

MANUAL step 3 now says the spaces are invisible in the screenshot, and points to
`record-output.log` line 3 (`composer: "   "`) as the evidence. It also says that Send is
`aria-disabled`, so blank text never reaches `prepareMessage` in the UI, and that the `"blank"`
refusal is covered by `prepareMessage.test.ts` (step 5). SUMMARY Unverified says the same.

## Still sound

Everything listed under "Checked and sound" in REVIEW-1 still holds. The non-evidence files in the
worktree are the same set as in round 1, and `code-check` is green on them.
