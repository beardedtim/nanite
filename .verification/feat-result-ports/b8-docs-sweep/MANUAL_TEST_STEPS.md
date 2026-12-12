# Manual test steps: docs and comments match Result ports (b8-docs-sweep)

This node changes docs and comments only. Every step is a command or a read, run from the worktree
root (`/home/mothew/Projects/nanite/.worktrees/b8-docs-sweep`, or the merged checkout). The
diffs compare against `d63cfa7`, the commit this node started from.

## Setup

```sh
pnpm install
```

## Steps

1. Run `python3 .verification/feat-result-ports/b8-docs-sweep/check-table.py`
   **Expect:** `grep hits: 125, table rows: 125`, both lists empty, exit 0. Then read
   `.verification/feat-result-ports/b8-docs-sweep/step-8.1-table.md`: no row is a doc comment that
   describes a throw or rejection for an expected failure. Every remaining hit is the `rejected`
   kind, a test, a library's behaviour the adapter catches, or a bug path.

2. Run `git diff d63cfa7 -- packages apps` (`d63cfa7` is this node's base commit).
   **Expect:** one hunk, in `packages/adapters/memory/scriptedAssistant.ts`, inside the doc comment
   of `createScriptedAssistant`; no code line changes.

3. Run `timeout 300 pnpm --filter @nanite/adapters exec vitest run memory/scriptedAssistant`
   **Expect:** all pass. (The comment change is backed by a probe run, recorded in
   `scripted-invalid-preaborted-probe.log`: an invalid script rejects, and with an already-aborted
   signal it ends with no chunks.)

4. Read `.docs/ARCHITECTURE.md`, section "Ports and failures", the paragraph after the bullets.
   **Expect:** use-cases don't `try/catch` around a port call to handle an expected failure; a
   use-case with no safety-net wrapper (`prepareMessage`, the stream in `sendMessage`) may `catch`
   only as its bug net, since a throw or rejection there is a bug, never an expected failure. The
   rule is by purpose, not count: `sendMessage.ts` has several such catches (`closeQuietly`, the
   race guard at ~68, the bug net at ~300, the closing-events guard at ~309). Compare with `packages/use-cases/chat/prepareMessage.ts:56-81` and
   `sendMessage.ts:250-302`.

5. Read `.docs/ARCHITECTURE.md`, Enforcement, the bullet for `.biome/no-adapter-throw.grit`.
   **Expect:** it claims only that a `throw` statement in `packages/adapters/**`, outside tests
   and their support files, fails lint without a `biome-ignore lint/plugin/no-adapter-throw`
   comment; it names what the lint can't see (`Promise.reject`, `new Promise` calling `reject`,
   `throwIfAborted()`, an unwrapped library call) and the comments that silence it
   (a file-wide `biome-ignore-all` or a plugin-wide `biome-ignore lint/plugin`). Compare with
   `.verification/feat-result-ports/b7-adapter-throw-lint/HANDOFF.md` and the override in
   `biome.jsonc` (`grep -n no-adapter-throw -B10 biome.jsonc`). The other Enforcement bullets are
   unchanged: `git diff d63cfa7 -- .docs/ARCHITECTURE.md` shows only these two hunks from this node.

6. Read `.docs/TESTING.md`, "Failures at a port", third bullet.
   **Expect:** each use-case that calls a port is tested against a fake of that port that throws;
   the file need not be called `neverThrows`; chat's are the throwing clock and IDs in
   `prepareMessage.test.ts` (`grep -n "without throwing" packages/use-cases/chat/prepareMessage.test.ts`)
   and the throwing-Assistant cases in `sendMessageFailure.test.ts`. Check the latter:
   `grep -n "bug-path" packages/use-cases/chat/sendMessageFailure.test.ts` prints the label at
   line ~69.

7. Read `.docs/adr/0004-ports-return-a-result-and-only-bugs-throw.md`, Consequences.
   **Expect:** two changes only (`git diff d63cfa7 -- .docs/adr`): the stream bullet adds that an
   abort just ends the stream (D2), and the last bullet says the plugin flags `throw` statements
   outside tests and can't see a rejection or a library call that throws. Compare with
   `packages/use-cases/chat/ports.ts:30-39`.

8. Run `git diff d63cfa7 --stat -- .docs/GLOSSARY.md`
   **Expect:** no output (8.5: no glossary change).

9. Run `timeout 600 pnpm code-check; echo exit=$?`
   **Expect:** `exit=0`, no warnings or errors.

## Not covered

- Doc comments outside `packages/use-cases`, `packages/adapters` and `apps/web/src` (the plan's
  grep scope), such as `packages/features`, `packages/widgets` and `services/`.
- Whether future per-`kind` wording (D4 follow-up) will need the docs to change again.
