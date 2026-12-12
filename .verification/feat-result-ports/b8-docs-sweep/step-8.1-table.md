# Step 8.1: every grep hit and its verdict

Command (run from the worktree root; `--exclude-dir=node_modules` keeps installed packages out):

```sh
grep -rn -i --exclude-dir=node_modules "reject\|throws\b" packages/use-cases packages/adapters apps/web/src
```

125 hits, before and after this node (full output: `step-8.1-grep.txt`). The only comment changed
in this sweep, `scriptedAssistant.ts:252-253`, still matches and is listed below. No hit is a doc
comment that describes a rejection or throw for an **expected** failure.

Verdicts:

- **kind**: the word is the error kind `rejected` (D1, R3), a value or a comment naming it. Not
  about throwing.
- **test**: a test name, assertion or test helper. Not a doc comment on production code.
- **bug**: a comment that describes a throw or rejection as a bug path, or a use-case that "never
  throws". Kept.
- **lib**: describes what a third-party library or its fake throws, which the adapter catches.
  Kept.
- **changed**: rewritten in this node.

| Hit | Verdict | Note |
| --- | --- | --- |
| use-cases/identity/ports.ts:9 | kind | `IdentityError` doc: `rejected` |
| use-cases/identity/ports.ts:15 | kind | type member |
| use-cases/identity/ports.ts:23 | bug | "its promise rejects only for a bug" |
| use-cases/identity/neverThrows.test.ts:78, 91, 103, 113 | test | bug-path test names/comment |
| use-cases/notes/note.test.ts:71, 75 | test | schema test names |
| use-cases/identity/restoreSession.ts:28 | bug | "Never throws: a failure is reported as `sessionFailed`" |
| use-cases/notes/loadNotes.ts:23 | bug | "Never throws: every failure, a repository `err` or a bug ..." |
| use-cases/identity/reportingSessionFailures.ts:7 | bug | the safety net |
| use-cases/notes/neverThrows.test.ts:64, 81 | test | throwing repository = bug |
| use-cases/notes/deleteNote.ts:36 | bug | "Never throws" |
| use-cases/notes/updateNote.test.ts:134 | test | "A clock that throws is a bug" |
| use-cases/chat/sendMessageStart.test.ts:56, 169 | test | bug-path test names |
| use-cases/chat/prepareMessage.ts:58 | bug | "Never throws"; the `catch` is its bug net |
| use-cases/notes/createNote.test.ts:84 | test | "is a bug: it reaches the safety net" |
| use-cases/identity/signIn.ts:37 | bug | "Never throws: a redirect that fails is reported as `sessionFailed`" |
| use-cases/chat/testChat.ts:65, 66, 69, 70, 72 | test | `rejectOnAbort`, documented as the bug path |
| use-cases/identity/signOut.ts:23 | bug | "Never throws ... after `signedOut`" (R1 order) |
| use-cases/identity/completeSignIn.test.ts:40 | kind | `fakeIdentity` answers `rejected` |
| adapters/memory/inMemoryIdentity.ts:16 | kind | answers `rejected` |
| adapters/memory/inMemoryIdentity.ts:148 | kind | value |
| use-cases/chat/sendMessageFailure.test.ts:68 | test | labels Chat's bug-path tests |
| use-cases/chat/sendMessageFailure.test.ts:146, 187 | test | test names |
| use-cases/notes/ports.ts:9, 17 | kind | `NotesStorageError` |
| use-cases/notes/ports.ts:22 | bug | "never rejects for one. A rejection means a bug." |
| use-cases/identity/testPorts.ts:20, 63 | kind | fake answers `rejected` |
| use-cases/identity/testPorts.ts:85 | bug | `throwingIdentity`: "a bug" |
| use-cases/chat/conversation.test.ts:41, 71, 80 | test | test names |
| adapters/oidc/oidcIdentityErrors.test.ts:12, 75, 82, 108, 111, 131 | test | `err`, never a rejection; `rejected` kind |
| use-cases/identity/completeSignIn.ts:26 | bug | "Never throws" |
| adapters/memory/inMemoryNotesRepository.ts:21 | bug | "an invalid seed throws" (D5, has `biome-ignore`); invalid note is `rejected` |
| adapters/storage/localStorageNotesRepository.test.ts:161, 162, 174, 177, 182 | test | own-code bug rejects |
| use-cases/notes/updateNote.ts:69, 70 | bug | "a clock that throws is a bug" |
| use-cases/notes/reportingFailures.ts:7 | bug | the safety net |
| adapters/memory/scriptedAssistant.ts:249 | bug | abort ends with "no rejection" (D2) |
| adapters/memory/scriptedAssistant.ts:252 | changed | invalid script (D5) rejects; now also says a pre-aborted signal just ends it |
| use-cases/notes/testPorts.ts:80 | bug | `throwingNotesRepository`: "stands in for a bug" |
| use-cases/chat/sendMessageStop.test.ts:10, 61, 62, 65, 101, 110, 112 | test | `rejectOnAbort` bug path; throw after abort |
| use-cases/notes/createNote.ts:35, 36 | bug | "Never throws ... a clock or ID source that throws is a bug" |
| use-cases/chat/sendMessage.ts:15 | bug | `closeQuietly` "never throws" |
| use-cases/chat/sendMessage.ts:67 | bug | code comment: an unhandled rejection after an abort |
| use-cases/chat/sendMessage.ts:232 | bug | "the Assistant fails or throws": `failed` chunk or a bug |
| use-cases/chat/sendMessage.ts:247 | bug | anything after the abort counts as Stopped |
| use-cases/chat/sendMessage.ts:250, 251 | bug | "An Assistant that throws or rejects has a bug; the `catch` here is the safety net" |
| use-cases/chat/sendMessage.ts:301 | bug | "the Assistant threw or rejected, which is a bug" |
| use-cases/chat/ports.ts:35, 37, 38 | bug | expected failure is `failed`; abort, no rejection; throw/reject is a bug |
| adapters/storage/localStorageNotesRepository.ts:23 | bug | `settle()`: own-code throw is a bug, a rejection |
| adapters/storage/localStorageNotesRepository.ts:83 | kind | `rejected` err |
| adapters/storage/localStorageNotesRepository.ts:85 | bug | a throwing `Storage` call becomes an `unavailable` err |
| adapters/storage/localStorageNotesRepository.ts:88 | bug | own-code throw rejects; empty prefix throws (D5) |
| adapters/storage/localStorageNotesRepository.ts:104 | bug | SecurityError becomes an err |
| adapters/oidc/oidcManager.test.ts:99, 104 | test | `rejected` kind |
| adapters/oidc/testManager.ts:24, 26, 28, 31, 35, 56, 64, 73, 85, 93 | lib | the fake `oidc-client-ts` manager rejects, as the library does; the adapter turns that into `err` |
| adapters/oidc/oidcIdentity.ts:10 | lib | the library's `Error`s, told apart by message |
| adapters/oidc/oidcIdentity.ts:32, 37, 40, 41 | kind | `rejected` |
| adapters/oidc/oidcIdentity.ts:46 | lib | `attempt` turns what the client throws or rejects with into an `err` |
| adapters/oidc/oidcIdentity.ts:104 | kind | `rejected` |
| adapters/http/httpNotesRepository.ts:99, 103, 180, 192 | kind | `rejected` |
| adapters/memory/inMemoryIdentity.test.ts:124, 129 | test | `rejected` kind |
| adapters/http/httpNotesRepository.contract.test.ts:64, 137, 153, 184, 185, 193, 218, 271 | test | contract test |
| adapters/memory/scriptedAssistant.test.ts:152 | test | "without rejecting" |
| adapters/shared/notesRepositorySuite.ts:123 | test | shared suite: `rejected` kind |
| adapters/shared/storedNote.ts:23, 27, 30, 33 | kind | `NoteRejected` / `rejected` |
| apps/web/src/state/serialQueue.ts:8 | bug | a generic queue: a task that rejects passes the rejection on. Its tasks are drained use-cases, which never throw, so a rejection here is a bug |

Count check: a script matched every `file:line` in this table against `step-8.1-grep.txt`: 125 in each, none missing, none extra.

## Wider sweep (beyond the plan's grep)

The plan's pattern misses the bare word "throw". Comment lines with `throw|threw|thrown|throwing`
in non-test files (`grep -rnE -i "^\s*(\*|//|/\*\*).*\b(throw|threw|thrown|throwing)\b" ...`) give
19 more lines: the two `reportingFailures` wrappers, the notes and identity `events.ts` headers
("the use-cases never throw"), `sendMessage.ts:187-256, 301, 310`, `prepareMessage.ts:59`,
`localStorageNotesRepository.ts:21, 87`, and the three `biome-ignore lint/plugin/no-adapter-throw`
comments. Each is a bug path or a "never throws" guarantee. None changed.

`catch` sites in `apps/web/src` and `packages/use-cases` (non-test): `serialQueue.ts:14`, the two
safety-net wrappers, `sendMessage.ts` (`closeQuietly`, the race guard, the bug net at 300, the
closing-events guard at 309) and `prepareMessage.ts:80` (its bug net). None handles an expected
failure, so no code needs a change.
