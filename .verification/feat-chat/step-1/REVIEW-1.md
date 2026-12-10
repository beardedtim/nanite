VERDICT: CHANGES REQUESTED

Step 1 (Chat domain), round 1. Reviewed the working tree against PLAN.md step 1, ARCHITECTURE, TESTING and GLOSSARY.

`pnpm code-check`: ran it myself, unpiped. **exit=0**. use-cases 111 tests (67 chat), components 14, adapters 48, widgets 17, features 40, web 25. Biome reported no warnings or infos.

## Findings

### should-fix

1. **`packages/use-cases/chat/sendMessage.ts:54-59`: Stop is not prompt, and may not happen at all, when the adapter ignores the signal and its `next()` resolves at once.**
   - The wrapper's `next()` always calls `iterator.next()` and then races it against `aborted`. If the adapter's `next()` returns a promise that has already resolved, `next` is first in the array passed to `Promise.race`, so it wins even after the abort.
   - Failure scenario: a plain-object iterator, for example a buffered SSE reader, that returns `Promise.resolve(chunk)` and ignores both `signal` and `return()`. The User presses Stop and the Reply keeps streaming.
   - I reproduced this in a copy of the package. After `controller.abort()`, 50 more `textDelta` events arrived (51 `next()` calls), and the stream never stopped.
   - With the same adapter, a `finished` chunk can also win after Stop, so a Reply the User Stopped is recorded as finished.
   - This contradicts the documented claim "`next()` is raced against the abort, so Stop is prompt even if an adapter ignores the signal" (PLAN open questions; doc comment at line 29).
   - Fix (verified: all 67 existing tests stay green, and a probe test that fails today passes): at the top of the wrapper's `next()`, add `if (signal.aborted) return Promise.resolve(done);`.
   - Add a test for it: a plain-object iterator whose `next()` resolves at once; abort after the first delta; expect exactly `partFinished` and then `replyStopped`.

### nit

2. **`sendMessage.ts:78-81, 96` and `chatReducer.ts:521-527`: a `partStarted` of a kind unknown at runtime throws off Part numbering.**
   - `partEvents` counts the unknown Part, but the reducer ignores it, so from then on the indices in `sendMessage` and the reducer disagree.
   - Probe: chunks `partStarted{kind:"toolCall"}`, `partFinished`, `partStarted{kind:"text"}`, `textDelta "lost?"`, `finished`. The folded Reply has `parts: []`, so the text is silently lost.
   - Types prevent this today. Unknown chunk _types_ are skipped on purpose, though, so unknown _kinds_ should get the same treatment: skip them in `partEvents` without numbering them.
   - Alternatively, narrow `ReplyChunk.partStarted.kind` and the `partStarted` event's `kind` to the kinds that stream (`"text"`). Tool Calls arrive through their own `toolStarted` chunk and event, so `PartKind` growing to include `toolCall` would not make `partStarted{kind:"toolCall"}` legal.
3. **`sendMessage.ts:43-52`: the abort listener is never removed when the stream ends normally.**
   - It keeps the closure and the adapter iterator alive for as long as the signal lives.
   - This is harmless with one `AbortController` per Reply, which is the plan for step 6. It would leak if a caller reuses a long-lived signal.
   - Fix: pass `{ once: true, signal: cleanup }`, or remove the listener in `return()` and when `done` arrives.

## Checked and fine

- **Abort races.**
  - Already aborted: `messageSent`, `replyStarted`, `replyStopped`, and the Assistant is never called. Tested.
  - Abort while the generator waits at a `yield` (slow consumer): the probe gave `…textDelta, partFinished, replyStopped`.
  - Abort during a pending `next()`: the `aborted` promise wins and the adapter's `return()` is called. I probed with an adapter that honours `return()` (returned=1). The late chunk is dropped, and a late rejection is handled (`next.catch`).
  - Throw after the abort counts as Stopped. Throw before it counts as failed, including an `AbortError`.
- **Iterator cleanup.**
  - `return()` reaches the adapter on `finished` (via `break`), on abort (via the listener), and when the consumer calls `generator.return()` (probe: closed=1).
  - When the stream throws, the adapter's iterator is already done, so it needs no cleanup.
  - Removing `closeQuietly` from the abort listener turns "Stops mid-Reply" red, so the test covers it.
- **Terminal events.** `endEvent` is always the last thing yielded and is reached exactly once. A Part left open is closed before it. No event can follow it.
- **User's Message reaches the adapter.** It gets `[...conversation.messages, message]`, and the test compares it with `toStrictEqual`, signal included.
- **Part bookkeeping** for text (loose text, Parts left open, Parts in order): correct and tested.
- **Reducer.**
  - Exhaustive over events and Part kinds (`satisfies never`), and an unknown event at runtime leaves state alone.
  - Unknown Conversation or Message IDs: state comes back unchanged (the same object).
  - Deltas and end events after a Reply has ended are ignored.
  - Immutable: a new Map, spreads and `Array.prototype.with`, and the old state is left alone (tested).
  - An Archived Conversation takes no new Messages, but a Reply already going can still end.
- **Architecture.**
  - use-cases imports only zod.
  - Types are inferred from zod schemas.
  - The single `index.ts` exports the public surface, and the test helpers are not exported.
  - Glossary terms are used correctly: Conversation, Message, Reply, Part, Stop/Stopped, Archived.
- **Red tests.** 32 entries, matching SUMMARY. I reproduced 3 in a scratch copy, and each went red as recorded:
  - Removing the race: "ignores the signal" timed out and "after the abort" failed.
  - Removing the final `parts.finish()`: 3 tests failed (the recorded test plus 2 more).
  - Removing `settles`: 5 tests failed, including all 3 recorded.

## The plan's step 1 deviations

All are sound and leave Tool Calls and Feature Calls possible without reshaping.

- **`{ conversation, text }` input:** right, since the use-case needs `status` and `lifecycle`.
  - Step 6 caveat: the check uses the snapshot the app passes in. Two `send` calls in the same tick, before the reducer has run, both see `idle`. The provider must guard synchronously, for example by checking its per-Conversation `AbortController`.
- **Sync archive and unarchive:** right for pure code.
- **`ReadonlyMap`:** fine, given Q8 (Conversations live in memory only).
- **The extra stream rules and `replyFailedMessage`:** good, apart from finding 1.
- **A clock or ID failure throws before any event:** good, and documented for step 6.
- **The `testPorts` move:** the notes tests still pass (44).
- **Next designs:**
  - A `toolCall` Part slots into `partSchema` and `emptyPart`, and `ReplyOutcome` stays separate. A failed Tool Call stays on its Part.
  - `toolStarted` can reuse `partEvents.start` once that takes a Part rather than a `kind`.
  - Feature Calls need nothing new from the domain beyond a Part.
