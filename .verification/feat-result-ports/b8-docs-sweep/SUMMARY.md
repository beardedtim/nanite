# Summary: b8-docs-sweep (Part B, Step 8)

Docs and comments only; no behaviour changes.

## Files changed

- `.docs/ARCHITECTURE.md`
  - "Ports and failures": use-cases don't `try/catch` around a port call **to handle an expected
    failure**; a use-case with no safety-net wrapper (`prepareMessage`, the stream in
    `sendMessage`) may `catch` only as its bug net: a throw or rejection there is a bug, never an
    expected failure (8.2).
  - Enforcement, `no-adapter-throw.grit` bullet: now claims only what the lint does (b7 hand-off).
    It flags a `throw` statement in `packages/adapters/**` outside tests and their support files,
    unless it has a `biome-ignore lint/plugin/no-adapter-throw` comment. It names what the lint
    can't see, and the comments that silence it. a5's other Enforcement bullets are untouched.
- `.docs/TESTING.md`, "Failures at a port": each use-case that calls a port is tested against a
  fake of that port that throws; the file need not be called `neverThrows`; chat's are the
  throwing clock and IDs in `prepareMessage.test.ts` and the throwing-Assistant cases in
  `sendMessageFailure.test.ts` (8.3).
- `.docs/adr/0004-ports-return-a-result-and-only-bugs-throw.md`, Consequences (8.4), two edits:
  - The stream bullet adds D2: an abort just ends the stream, so an adapter wrapping `fetch` must
    not let its `AbortError` reject it. The ADR said nothing about aborts, and before this change a
    rejection on abort was the norm (`fetch`'s behaviour, the old `abortion()` fake).
  - The plugin sentence said it "flags every other `throw` in the adapters". It now says `throw`
    statements outside tests, and that it can't see a rejection or a library call that throws.
  - Checked and unchanged: "not found" is `ok(undefined)`; `prepareXxx` returns a `Result`; the
    D5 construction throws are bug sites with `biome-ignore` (matches "An adapter may still throw
    at a real bug site"); the bug-net catches in `prepareMessage` and `sendMessage` fit "only the
    use-case's safety net catches it"; `signOut`'s order (R1) and the `rejected` kind (R3) aren't
    in the ADR.
- `packages/adapters/memory/scriptedAssistant.ts`: one doc-comment line. An invalid script rejects
  before anything is sent, "unless `signal` has already aborted, when it just ends". This fixes the
  doc half of the Follow-up "`scriptedAssistant.play` returns before `parseSteps` on a pre-aborted
  signal".
- `.docs/GLOSSARY.md`: no change (8.5).

## Claims and evidence

| Claim | Evidence |
| --- | --- |
| The 8.1 grep finds no doc comment describing a throw/rejection for an expected failure | `step-8.1-table.md` (every hit with a verdict), `step-8.1-grep.txt`, `check-table.py` (table = grep, 125 = 125) |
| No code needing a change: no `catch` in use-cases or the app handles an expected failure | `step-8.1-table.md`, "Wider sweep" |
| An invalid script ends quietly on a pre-aborted signal, and rejects otherwise | `scripted-invalid-preaborted-probe.log` |
| Only comments changed in code | `diff.patch` (one hunk in `packages/`, inside a `/** */` block) |
| `pnpm code-check` exits 0 with no diagnostics, after the last change | `code-check.log` |
| Test counts unchanged | `baseline-code-check.log` vs `code-check.log`: lib 6, components 34, use-cases 245, adapters 144, widgets 41, features 71, web 46 |

## Deviations

- **8.2 is worded by purpose, not count** (review round 1). The plan says such a use-case "may keep
  one `catch` as its bug net", but `sendMessage.ts` has several bug-path catches: `closeQuietly`,
  the race guard on a lost `next()`, the bug net around the stream, and the closing-events guard.
  The doc says these use-cases may `catch` only as a bug net, since a throw or rejection there is a
  bug, never an expected failure.

- **The scripted Assistant's comment** is outside the 8.1 list of "port and adapter doc comments
  describe `ok` and `err`", but it is a grep hit whose wording was wrong (plan Follow-ups, b6
  review). Changing the comment, not the code, keeps this node to docs. The code behaviour (a
  pre-aborted signal hides an invalid script) is left as the Follow-up says: not a regression.
- **The ADR gained one sentence on aborts.** The brief asks to change "only what went
  differently"; D2 is a decision the ADR didn't record, and it changes what an adapter must do
  with `fetch`'s `AbortError`, so a reader of the ADR alone would get it wrong.

## Unverified

- None for the claims above. Not checked: doc comments outside the plan's grep scope
  (`packages/features`, `packages/widgets`, `services/`).
