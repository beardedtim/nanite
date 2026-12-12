# Review 1: b8-docs-sweep

VERDICT: CHANGES REQUESTED

## Findings

### should-fix

1. **`.docs/ARCHITECTURE.md:284-285`: "may keep one `catch` as its bug net, and nothing else" is
   false for `sendMessage`.** `packages/use-cases/chat/sendMessage.ts` has four catch sites around
   the Assistant's stream or its own yields: `closeQuietly` (`:19` `.catch` and `:20` `catch`,
   around `iterator.return()`), the race guard (`:68`, `next.catch`), the bug net (`:300`), and the
   closing-events guard (`:309`). The node's own `step-8.1-table.md` ("Wider sweep") lists all of
   them. None handles an expected failure, so the code is fine. The problem is the sentence.
   **Failure scenario:** an agent reviewing or editing `sendMessage` follows ARCHITECTURE literally.
   It flags `closeQuietly` and the closing-events guard as rule violations, or removes them. Without
   them, an abandoned rejection goes unhandled, or a caller's `throw()` during the closing events
   escapes the "never throws" use-case. Fix: keep the rule about purpose, not count. For example:
   "A use-case with no safety-net wrapper (`prepareMessage`, the stream in `sendMessage`) may
   `catch` only as its bug net: a throw or rejection there is a bug, never an expected failure."
   (The plan's 8.2 wording says "one `catch`", but the plan asks for the doc to match the code, and
   the code has more than one.)

### nit

2. **`.docs/TESTING.md:59-62`: "one fake that throws ... and tests its use-cases against it"
   over-claims for chat.** Chat's throwing-Assistant cases (`sendMessageFailure.test.ts:68-120`)
   are three inline fakes, and they cover only `sendMessage`. `prepareMessage`'s bug net is
   tested with a throwing clock and ID source in `prepareMessage.test.ts:90,99`, and
   `archiveConversation` calls no port. Notes (`throwingNotesRepository`, all four use-cases) and
   identity (`throwingIdentity`, `cases` in `neverThrows.test.ts`) match the sentence. **Failure
   scenario:** a reader looks for one chat fake used by every chat use-case and doesn't find it.
   Suggested wording: "tests each use-case that calls a port against a fake that throws", and name
   `prepareMessage.test.ts` next to `sendMessageFailure.test.ts`.
3. **`.docs/ARCHITECTURE.md:523-524`: "So do a file-wide `biome-ignore-all` and a plugin-wide
   `biome-ignore lint/plugin`"** follows "all pass it". A comment doesn't "pass" a lint; it
   silences it. Suggest: "A file-wide `biome-ignore-all` or a plugin-wide `biome-ignore lint/plugin`
   also silences it."

## Checked and sound

- **`pnpm code-check`** (run unpiped, `timeout 300`): exit 0, no diagnostics. Test counts match
  SUMMARY (adapters 144, widgets 41, features 71, web 46, and the rest).
- **Scope** matches the DAG row and plan Step 8: three docs and one doc comment. No code change
  (`git diff d63cfa7 -- packages apps` has one hunk, inside the `/** */` block). `GLOSSARY.md` is
  unchanged.
- **Lint bullet vs `biome.jsonc:192-204` and `.biome/no-adapter-throw.grit`**: the plugin matches
  `JsThrowStatement()` only. The override excludes `*.test.ts(x)`, `http/test/**`,
  `oidc/testManager.ts` and `shared/notesRepositorySuite.ts`, so "outside tests and their support
  files" is accurate. The blind spots and silencers match b7's HANDOFF exactly. The old
  over-claim ("only this plugin stops an adapter from throwing") is gone.
- **ADR 0004's abort sentence** matches `chat/ports.ts:33-38` (the stream returns on abort, with no
  `failed` chunk and no rejection, and a rejection is a bug) and the scripted Assistant's `play`
  (`scriptedAssistant.ts:193-204`). `sendMessage` tolerates a throw after an abort as Stopped, but
  only as a safety net (`:247-255`). That doesn't contradict the ADR's "must not". The deviation
  (adding D2, which the ADR never recorded) is justified and stays to one sentence. The plugin
  sentence is correctly narrowed. The remaining Consequences (`ok(undefined)`, `prepareXxx`
  Result, D5 bug-site throws with `biome-ignore`) match the code. The ADR edits are minimal.
- **`scriptedAssistant.ts:252-253`**: true. `play` returns on `signal.aborted` before `playScript`
  is iterated, so `parseSteps` never runs. `parseSteps` validates the whole script up front, so
  "rejects before anything is sent" holds otherwise. The probe log shows 2 passed.
- **step-8.1-table.md**: `check-table.py` re-run gives 125 = 125, exit 0. Twelve verdicts confirmed
  against source: identity/ports.ts:23, notes/ports.ts:22, inMemoryNotesRepository.ts:21,
  localStorageNotesRepository.ts:23, :88, :104, oidcIdentity.ts:10, :46, serialQueue.ts:8,
  sendMessage.ts:232, inMemoryIdentity.ts:16, httpNotesRepository.ts:99. All correct.
- **Missed comments**: a wider sweep (`throw|threw|thrown|throwing|raise`,
  `fail(s|ed)`, `Promise.reject`, `reject(` over use-cases, adapters, the port files and
  `apps/web/src`, non-test) found no doc comment describing a throw or rejection for an expected
  failure. The app's `throw new Error` sites (`main.tsx:17` and the store-context hooks) are wiring
  bugs.
- **Manual test steps**: steps 1, 3, 6 and 8 run as written and give the stated results. The line
  references in steps 4, 6 and 7 are right. Step 4's **Expect** will need updating with finding 1.
- **red-tests.md**: "None" is appropriate for a docs node. The comment's behaviour claim is backed
  by the probe.
- **Hand-off**: b7's note was acted on in full. No later node depends on b8, so no HANDOFF.md is
  needed.
- **Voice**: `.claude/skills/writing-for-agents/SKILL.md` does not exist, so voice was not checked
  against it. The new prose is plain and short, apart from nit 3.
