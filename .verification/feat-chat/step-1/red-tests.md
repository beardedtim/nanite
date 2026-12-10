# Red tests: step 1 (chat domain)

Each bug was applied alone, the named test(s) run with `npx vitest run <file> -t <filter>`, then the file restored from a backup.

## reducer: Archived Conversation takes new Messages

- Bug: `chat/chatReducer.ts`: replaced

```
if (conversation.lifecycle === "archived") {
    return state;
```

with

```
if (conversation.lifecycle === "gone") {
    return state;
```

- Test: `chat/chatReducer.test.ts` -t `Archived` → **RED** (exit 1)

```
× adds nothing to an Archived Conversation 6ms
× starts no Reply in an Archived Conversation 2ms
FAIL  chat/chatReducer.test.ts > chatReducer > messageSent > adds nothing to an Archived Conversation
FAIL  chat/chatReducer.test.ts > chatReducer > replyStarted > starts no Reply in an Archived Conversation
Tests  2 failed | 13 skipped (15)
AssertionError: expected Map{ 'c-1' => { id: 'c-1', …(3) } } to be Map{ 'c-1' => { id: 'c-1', …(3) } } // Object.is equality
- Expected
AssertionError: expected Map{ 'c-1' => { id: 'c-1', …(3) } } to be Map{ 'c-1' => { id: 'c-1', …(3) } } // Object.is equality
```

## reducer: deltas applied after the Reply ended

- Bug: `chat/chatReducer.ts`: replaced

```
reply.outcome.state !== "replying"
```

with

```
reply.outcome.state === "nope"
```

- Test: `chat/chatReducerEndings.test.ts` -t `once the Reply has ended` → **RED** (exit 1)

```
× ignores partStarted once the Reply has ended 6ms
× ignores textDelta once the Reply has ended 1ms
× ignores replyFinished once the Reply has ended 1ms
× ignores replyStopped once the Reply has ended 1ms
Tests  5 failed | 16 skipped (21)
AssertionError: expected Map{ 'c-1' => { id: 'c-1', …(3) } } to be Map{ 'c-1' => { id: 'c-1', …(3) } } // Object.is equality
- Expected
AssertionError: expected Map{ 'c-1' => { id: 'c-1', …(3) } } to be Map{ 'c-1' => { id: 'c-1', …(3) } } // Object.is equality
```

## reducer: text delta replaces instead of appending

- Bug: `chat/chatReducer.ts`: replaced

```
text: part.text + event.text
```

with

```
text: event.text
```

- Test: `chat/chatReducer.test.ts` -t `appends each text delta` → **RED** (exit 1)

```
× appends each text delta to its Part 6ms
FAIL  chat/chatReducer.test.ts > chatReducer > Parts > appends each text delta to its Part
Tests  1 failed | 14 skipped (15)
AssertionError: expected [ { kind: 'text', …(1) }, …(1) ] to strictly equal [ { kind: 'text', …(1) }, …(1) ]
- Expected
```

## reducer: Part started at any index

- Bug: `chat/chatReducer.ts`: replaced

```
part !== undefined && event.index === reply.parts.length
```

with

```
part !== undefined
```

- Test: `chat/chatReducer.test.ts` -t `does not start at the end` → **RED** (exit 1)

```
× ignores a Part that does not start at the end of the Reply 5ms
FAIL  chat/chatReducer.test.ts > chatReducer > Parts > ignores a Part that does not start at the end of the Reply
Tests  1 failed | 14 skipped (15)
AssertionError: expected Map{ 'c-1' => { id: 'c-1', …(3) } } to be Map{ 'c-1' => { id: 'c-1', …(3) } } // Object.is equality
- Expected
```

## reducer: ending a Reply leaves the Conversation replying

- Bug: `chat/chatReducer.ts`: replaced

```
status: settles ? "idle" : conversation.status
```

with

```
status: conversation.status
```

- Test: `chat/chatReducerEndings.test.ts` -t `keeps the Reply's text` → **RED** (exit 1)

```
× replyFinished keeps the Reply's text and makes the Conversation idle 6ms
× replyStopped keeps the Reply's text and makes the Conversation idle 1ms
× replyFailed keeps the Reply's text, records the error and makes the Conversation idle 1ms
FAIL  chat/chatReducerEndings.test.ts > chatReducer: Reply endings, unknown IDs and archiving > how a Reply ends > replyFinished keeps the Reply's text and makes the Conversation idle
Tests  3 failed | 18 skipped (21)
AssertionError: expected { id: 'c-1', …(3) } to strictly equal { id: 'c-1', …(3) }
- Expected
AssertionError: expected { id: 'c-1', …(3) } to strictly equal { id: 'c-1', …(3) }
```

## reducer: unknown Message ID falls back to the last Message

- Bug: `chat/chatReducer.ts`: replaced

```
if (conversation === undefined || index === undefined || index === -1) {
```

with

```
if (conversation === undefined || index === undefined) {
    return state;
  }
  if (index === -1) {
    return changingReply(state, { conversationId, messageId: conversation.messages.at(-1)?.id ?? "" }, change, settles);
  }
  if (false) {
```

- Test: `chat/chatReducerEndings.test.ts` -t `Message it does not hold` → **RED** (exit 1)

```
× ignores textDelta for a Message it does not hold 5ms
× ignores replyFinished for a Message it does not hold 1ms
× ignores replyFailed for a Message it does not hold 1ms
FAIL  chat/chatReducerEndings.test.ts > chatReducer: Reply endings, unknown IDs and archiving > unknown IDs > ignores textDelta for a Message it does not hold
Tests  3 failed | 18 skipped (21)
AssertionError: expected Map{ 'c-1' => { id: 'c-1', …(3) } } to be Map{ 'c-1' => { id: 'c-1', …(3) } } // Object.is equality
- Expected
AssertionError: expected Map{ 'c-1' => { id: 'c-1', …(3) } } to be Map{ 'c-1' => { id: 'c-1', …(3) } } // Object.is equality
```

## reducer: unknown Conversation gets an entry

- Bug: `chat/chatReducer.ts`: replaced

```
  if (conversation === undefined || index === undefined || index === -1) {
    return state;
```

with

```
  if (conversation === undefined) {
    return withConversation(state, emptyConversation(conversationId));
  }
  if (index === undefined || index === -1) {
    return state;
```

- Test: `chat/chatReducerEndings.test.ts` -t `Conversation it does not hold` → **RED** (exit 1)

```
× ignores partStarted for a Conversation it does not hold 5ms
× ignores textDelta for a Conversation it does not hold 1ms
× ignores replyFinished for a Conversation it does not hold 1ms
× ignores replyStopped for a Conversation it does not hold 1ms
Tests  5 failed | 16 skipped (21)
AssertionError: expected Map{ …(2) } to be Map{ 'c-1' => { id: 'c-1', …(3) } } // Object.is equality
- Expected
```

## reducer: archive sets active

- Bug: `chat/chatReducer.ts`: replaced

```
lifecycle: "archived",
      });
```

with

```
lifecycle: "active",
      });
```

- Test: `chat/chatReducerEndings.test.ts` -t `archiv` → **RED** (exit 1)

```
× archives a Conversation, keeping its Messages 4ms
× archives a Conversation it has not seen 1ms
× lets a Reply already going end after the Conversation is Archived 1ms
FAIL  chat/chatReducerEndings.test.ts > chatReducer: Reply endings, unknown IDs and archiving > archiving > archives a Conversation, keeping its Messages
Tests  3 failed | 18 passed (21)
AssertionError: expected { id: 'c-1', …(3) } to strictly equal { id: 'c-1', …(3) }
- Expected
AssertionError: expected { id: 'new', messages: [], …(2) } to strictly equal { id: 'new', messages: [], …(2) }
```

## reducer: unknown event throws

- Bug: `chat/chatReducer.ts`: replaced

```
event satisfies never;
      return state;
```

with

```
event satisfies never;
      throw new Error("unknown");
```

- Test: `chat/chatReducer.test.ts` -t `event it does not know` → **RED** (exit 1)

```
× leaves state alone for an event it does not know 2ms
FAIL  chat/chatReducer.test.ts > chatReducer > leaves state alone for an event it does not know
Tests  1 failed | 14 skipped (15)
Error: unknown
```

## reducer: unknown Part kind gets a Part

- Bug: `chat/chatReducer.ts`: replaced

```
kind satisfies never;
      return undefined;
```

with

```
kind satisfies never;
      return { kind: "text", text: "" };
```

- Test: `chat/chatReducer.test.ts` -t `kind it does not know` → **RED** (exit 1)

```
× ignores a Part of a kind it does not know 6ms
FAIL  chat/chatReducer.test.ts > chatReducer > Parts > ignores a Part of a kind it does not know
Tests  1 failed | 14 skipped (15)
AssertionError: expected Map{ 'c-1' => { id: 'c-1', …(3) } } to be Map{ 'c-1' => { id: 'c-1', …(3) } } // Object.is equality
- Expected
```

## sendMessage: Assistant not given the new Message

- Bug: `chat/sendMessage.ts`: replaced

```
[...conversation.messages, message],
```

with

```
[...conversation.messages],
```

- Test: `chat/sendMessage.test.ts` -t `whole Conversation` → **RED** (exit 1)

```
× gives the Assistant the whole Conversation, ending with the new Message, and the signal 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > gives the Assistant the whole Conversation, ending with the new Message, and the signal
Tests  1 failed | 14 skipped (15)
AssertionError: expected [ { …(2) } ] to strictly equal [ { …(2) } ]
- Expected
```

## sendMessage: Parts not numbered

- Bug: `chat/sendMessage.ts`: replaced

```
    count += 1;

```

with

```

```

- Test: `chat/sendMessage.test.ts` -t `numbers each Part` → **RED** (exit 1)

```
× numbers each Part of the Reply in order 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > numbers each Part of the Reply in order
Tests  1 failed | 14 skipped (15)
AssertionError: expected [ { kind: 'text', text: 'OneTwo' } ] to strictly equal [ { kind: 'text', text: 'One' }, …(1) ]
- Expected
```

## sendMessage: text with no Part open is dropped

- Bug: `chat/sendMessage.ts`: replaced

```
const started = open === undefined ? [start("text")] : [];
```

with

```
if (open === undefined) { return []; }
        const started: ChatEvent[] = [];
```

- Test: `chat/sendMessage.test.ts` -t `no Part open` → **RED** (exit 1)

```
× keeps text that arrives with no Part open, and closes Parts left open 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > keeps text that arrives with no Part open, and closes Parts left open
Tests  1 failed | 14 skipped (15)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(5) ] to strictly equal [ { type: 'messageSent', …(2) }, …(8) ]
- Expected
```

## sendMessage: open Part not closed at the end

- Bug: `chat/sendMessage.ts`: replaced

```
  yield* parts.finish();

```

with

```

```

- Test: `chat/sendMessage.test.ts` -t `no Part open` → **RED** (exit 1)

```
× keeps text that arrives with no Part open, and closes Parts left open 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > keeps text that arrives with no Part open, and closes Parts left open
Tests  1 failed | 14 skipped (15)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(7) ] to strictly equal [ { type: 'messageSent', …(2) }, …(8) ]
- Expected
```

## sendMessage: keeps reading after finished

- Bug: `chat/sendMessage.ts`: replaced

```
ending = finishedChunk;
          break;
```

with

```
ending = finishedChunk;
          continue;
```

- Test: `chat/sendMessage.test.ts` -t `reads nothing after` → **RED** (exit 1)

```
× reads nothing after the Reply finishes, and lets the Assistant clean up 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > reads nothing after the Reply finishes, and lets the Assistant clean up
Tests  1 failed | 14 skipped (15)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(5) ] to strictly equal [ { type: 'messageSent', …(2) }, …(2) ]
- Expected
```

## sendMessage: unknown chunk fails the Reply

- Bug: `chat/sendMessage.ts`: replaced

```
// A chunk this version does not know is skipped.
        chunk satisfies never;
        return [];
```

with

```
chunk satisfies never;
        throw new Error("unknown chunk");
```

- Test: `chat/sendMessage.test.ts` -t `does not know` → **RED** (exit 1)

```
× skips a chunk it does not know 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > skips a chunk it does not know
Tests  1 failed | 14 skipped (15)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(2) ] to strictly equal [ { type: 'messageSent', …(2) }, …(2) ]
- Expected
```

## sendMessage: asks the Assistant even when already aborted

- Bug: `chat/sendMessage.ts`: replaced

```
if (!ports.signal.aborted) {
```

with

```
if (true) {
```

- Test: `chat/sendMessageStop.test.ts` -t `already aborted` → **RED** (exit 1)

```
× Stops at once, without asking the Assistant, when already aborted 6ms
FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > Stops at once, without asking the Assistant, when already aborted
Tests  1 failed | 4 skipped (5)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(2) ] to strictly equal [ { type: 'messageSent', …(2) }, …(2) ]
- Expected
```

## sendMessage: no race against the abort

- Bug: `chat/sendMessage.ts`: replaced

```
return Promise.race([next, aborted]);
```

with

```
return next;
```

- Test: `chat/sendMessageStop.test.ts` -t `ignores the signal|after the abort` → **RED** (exit 1)

```
× Stops promptly even when the Assistant ignores the signal 5008ms
× ignores chunks the Assistant sends after the abort 4ms
FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > Stops promptly even when the Assistant ignores the signal
FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > ignores chunks the Assistant sends after the abort
Tests  2 failed | 1 passed | 2 skipped (5)
TestTimeoutError: Test timed out in 5000ms.
AssertionError: expected { id: 'm-2', role: 'assistant', …(3) } to match object { …(2) }
- Expected
```

## sendMessage: a throw after abort counts as failed

- Bug: `chat/sendMessage.ts`: replaced

```
} else if (ports.signal.aborted) {
    outcome = { state: "stopped" };
  } else if (ending === "threw") {
    outcome = { state: "failed", error: replyFailedMessage };
```

with

```
} else if (ending === "threw") {
    outcome = { state: "failed", error: replyFailedMessage };
  } else if (ports.signal.aborted) {
    outcome = { state: "stopped" };
```

- Test: `chat/sendMessageStop.test.ts` -t `after the abort as Stopped` → **RED** (exit 1)

```
× counts any error the Assistant throws after the abort as Stopped 5ms
FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > counts any error the Assistant throws after the abort as Stopped
Tests  1 failed | 4 skipped (5)
AssertionError: expected { type: 'replyFailed', …(3) } to strictly equal { type: 'replyStopped', …(2) }
- Expected
```

## sendMessage: raw error shown to the User

- Bug: `chat/sendMessage.ts`: replaced

```
    } catch {
      ending = "threw";
```

with

```
    } catch (error) {
      ending = "threw";
      yield* parts.finish();
      yield { type: "replyFailed", ...reply, error: String(error) };
      return { state: "failed", error: String(error) };
```

- Test: `chat/sendMessageFailure.test.ts` -t `mid-Reply` → **RED** (exit 1)

```
× fails mid-Reply with a message for the User, keeping the text so far 5ms
FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails mid-Reply with a message for the User, keeping the text so far
Tests  1 failed | 3 skipped (4)
AssertionError: expected [ Array(2) ] to strictly equal [ Array(2) ]
- Expected
+     "error": "Error: ECONNRESET at Socket.onread (net.js:42)",
```

## sendMessage: any AbortError counts as Stopped

- Bug: `chat/sendMessage.ts`: replaced

```
    } catch {
      ending = "threw";
```

with

```
    } catch (error) {
      ending = (error as Error).name === "AbortError" ? "cutOff" : "threw";
      if (ending === "cutOff") { ending = finishedChunk; }
```

- Test: `chat/sendMessageFailure.test.ts` -t `AbortError` → **RED** (exit 1)

```
× fails, not Stops, on an AbortError the User did not ask for 5ms
FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails, not Stops, on an AbortError the User did not ask for
Tests  1 failed | 3 skipped (4)
AssertionError: expected { type: 'replyFinished', …(2) } to strictly equal { type: 'replyFailed', …(3) }
- Expected
```

## sendMessage: cut-off stream counts as finished

- Bug: `chat/sendMessage.ts`: replaced

```
let ending: typeof finishedChunk | "cutOff" | "threw" = "cutOff";
```

with

```
let ending: typeof finishedChunk | "cutOff" | "threw" = finishedChunk;
```

- Test: `chat/sendMessageFailure.test.ts` -t `without finishing` → **RED** (exit 1)

```
× fails when the Assistant's stream ends without finishing 5ms
FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails when the Assistant's stream ends without finishing
Tests  1 failed | 3 skipped (4)
AssertionError: expected { type: 'replyFinished', …(2) } to strictly equal { type: 'replyFailed', …(3) }
- Expected
```

## sendMessage: Assistant called outside the try

- Bug: `chat/sendMessage.ts`: replaced

```
    try {
      const stream = ports.assistant.reply(
        [...conversation.messages, message],
        ports.signal,
      );
```

with

```
    const stream = ports.assistant.reply(
        [...conversation.messages, message],
        ports.signal,
      );
    try {
```

- Test: `chat/sendMessageFailure.test.ts` -t `cannot start` → **RED** (exit 1)

```
× fails when the Assistant cannot start a Reply 3ms
FAIL  chat/sendMessageFailure.test.ts > sendMessage failure > fails when the Assistant cannot start a Reply
Tests  1 failed | 3 skipped (4)
Error: no service
```

## sendMessage: blank check without trim

- Bug: `chat/sendMessage.ts`: replaced

```
z.string().trim().min(1)
```

with

```
z.string().min(1)
```

- Test: `chat/sendMessage.test.ts` -t `blank text` → **RED** (exit 1)

```
× sends nothing for blank text "   " 4ms
× sends nothing for blank text "\n\t " 1ms
FAIL  chat/sendMessage.test.ts > sendMessage > what it will not send > sends nothing for blank text "   "
FAIL  chat/sendMessage.test.ts > sendMessage > what it will not send > sends nothing for blank text "\n\t "
Tests  2 failed | 1 passed | 12 skipped (15)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(2) ] to strictly equal []
- Expected
AssertionError: expected [ { type: 'messageSent', …(2) }, …(2) ] to strictly equal []
```

## sendMessage: sends to an Archived Conversation

- Bug: `chat/sendMessage.ts`: replaced

```
    conversation.lifecycle === "archived" ||

```

with

```

```

- Test: `chat/sendMessage.test.ts` -t `Archived` → **RED** (exit 1)

```
× sends nothing to an Archived Conversation 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > what it will not send > sends nothing to an Archived Conversation
Tests  1 failed | 14 skipped (15)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(2) ] to strictly equal []
- Expected
```

## sendMessage: sends while a Reply is in progress

- Bug: `chat/sendMessage.ts`: replaced

```
    conversation.status === "replying"

```

with

```
    false

```

- Test: `chat/sendMessage.test.ts` -t `in progress` → **RED** (exit 1)

```
× sends nothing while a Reply is in progress 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > what it will not send > sends nothing while a Reply is in progress
Tests  1 failed | 14 skipped (15)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(2) ] to strictly equal []
- Expected
```

## sendMessage: text trimmed

- Bug: `chat/sendMessage.ts`: replaced

```
parts: [{ kind: "text", text }],
```

with

```
parts: [{ kind: "text", text: text.trim() }],
```

- Test: `chat/sendMessage.test.ts` -t `as typed` → **RED** (exit 1)

```
× sends text as typed, surrounding space included 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > what it will not send > sends text as typed, surrounding space included
Tests  1 failed | 14 skipped (15)
AssertionError: expected { type: 'messageSent', …(2) } to match object { message: { parts: [ { …(2) } ] } }
- Expected
```

## sendMessage: reports the Message before reading the clock

- Bug: `chat/sendMessage.ts`: replaced

```
    createdAt: ports.clock.now(),
  };
  const reply: ReplyRef = { conversationId, messageId: ports.ids.next() };
  const createdAt = ports.clock.now();

  yield { type: "messageSent", conversationId, message };
```

with

```
    createdAt: "2026-12-09T10:00:00.000Z",
  };
  const reply: ReplyRef = { conversationId, messageId: ports.ids.next() };
  yield { type: "messageSent", conversationId, message };
  const createdAt = ports.clock.now();
```

- Test: `chat/sendMessage.test.ts` -t `time cannot be read` → **RED** (exit 1)

```
× throws before reporting anything when the time cannot be read 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > throws before reporting anything when the time cannot be read
Tests  1 failed | 14 skipped (15)
AssertionError: promise resolved "{ value: { …(3) }, done: false }" instead of rejecting
- Expected
```

## sendMessage: Assistant stream not closed

- Bug: `chat/sendMessage.ts`: replaced

```
        return: () => {
          closeQuietly(iterator);
```

with

```
        return: () => {
```

- Test: `chat/sendMessage.test.ts` -t `reads nothing after` → **RED** (exit 1)

```
× reads nothing after the Reply finishes, and lets the Assistant clean up 5ms
FAIL  chat/sendMessage.test.ts > sendMessage > reads nothing after the Reply finishes, and lets the Assistant clean up
Tests  1 failed | 14 skipped (15)
AssertionError: expected +0 to be 1 // Object.is equality
- Expected
```

## archive: wrong event

- Bug: `chat/archiveConversation.ts`: replaced

```
return { type: "conversationArchived"
```

with

```
return { type: "conversationUnarchived"
```

- Test: `chat/archiveConversation.test.ts` -t `` → **RED** (exit 1)

```
× reports the Conversation as Archived 4ms
FAIL  chat/archiveConversation.test.ts > archiveConversation > reports the Conversation as Archived
Tests  1 failed | 1 passed (2)
AssertionError: expected { Object (type, conversationId) } to strictly equal { type: 'conversationArchived', …(1) }
- Expected
```

## schema: outcome optional

- Bug: `chat/conversation.ts`: replaced

```
outcome: replyOutcomeSchema })
```

with

```
outcome: replyOutcomeSchema.optional() })
```

- Test: `chat/conversation.test.ts` -t `without an outcome` → **RED** (exit 1)

```
× rejects an Assistant Message without an outcome 6ms
FAIL  chat/conversation.test.ts > conversationSchema > rejects an Assistant Message without an outcome
Tests  1 failed | 4 skipped (5)
AssertionError: expected true to be false // Object.is equality
- Expected
```

## schema: text optional

- Bug: `chat/conversation.ts`: replaced

```
.object({ kind: z.literal("text"), text: z.string() })
```

with

```
.object({ kind: z.literal("text"), text: z.string().optional() })
```

- Test: `chat/conversation.test.ts` -t `without text` → **RED** (exit 1)

```
× rejects a text Part without text 5ms
FAIL  chat/conversation.test.ts > conversationSchema > rejects a text Part without text
Tests  1 failed | 4 skipped (5)
AssertionError: expected true to be false // Object.is equality
- Expected
```

## Restoration

Each file was restored from its `.bak` copy right after its run. After the whole run, `md5sum -c` over every `packages/use-cases/chat/*.ts` against checksums taken before the run passed (printed RESTORED), and `git status` shows only the intended changes. The bug list and runner live in the scratchpad (bugs.py, run.py), not in the repo.

# Round 2 (review REVIEW-1.md)

The 32 round-1 bugs were re-run against the round-2 code, all RED, files restored. Two patterns were updated for the new code: "no race against the abort" now replaces `return Promise.race([next, aborted]).then(` with `return next.then(`, and "Assistant stream not closed" now makes `return()` resolve `done` without `end(true)`. "a throw after abort counts as failed" still goes red against the rewritten test, in which the Assistant's read is pending when Stop arrives.

Each Stop check on its own is backed up by the others: the abort listener sets `ended`, so dropping only the pre-read check stays green by design. The bugs below remove what each test guards: all the checks together (round-1 behaviour), and the post-read check, which only the same-moment test reaches.

## R2 sendMessage: reads and passes on chunks after Stop (round-1 behaviour: no pre- or post-read check)

- Bug: `chat/sendMessage.ts`: replaced

```
if (ended || signal.aborted) {
---
              if (signal.aborted) {
                return end(true);
              }

```

with

```
if (false) {
---

```

- Test: `chat/sendMessageStop.test.ts` -t `resolve at once` → **RED** (exit 1)

```
× Stops after the next read instead of streaming on 8ms
× records a Stopped Reply as Stopped even if it would finish next 1ms
× drops a chunk that arrives in the same moment as the Stop 2ms
FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > with an Assistant whose reads resolve at once and ignore Stop > Stops after the next read instead of streaming on
Tests  3 failed | 5 skipped (8)
AssertionError: expected [ Array(55) ] to strictly equal [ { type: 'messageSent', …(2) }, …(5) ]
- Expected
AssertionError: expected { type: 'replyFinished', …(2) } to strictly equal { type: 'replyStopped', …(2) }
```

## R2 sendMessage: no check after the read (a chunk resolved with the Stop is passed on)

- Bug: `chat/sendMessage.ts`: replaced

```
              if (signal.aborted) {
                return end(true);
              }

```

with

```

```

- Test: `chat/sendMessageStop.test.ts` -t `same moment` → **RED** (exit 1)

```
× drops a chunk that arrives in the same moment as the Stop 7ms
FAIL  chat/sendMessageStop.test.ts > sendMessage Stop > with an Assistant whose reads resolve at once and ignore Stop > drops a chunk that arrives in the same moment as the Stop
Tests  1 failed | 7 skipped (8)
AssertionError: expected { id: 'm-2', role: 'assistant', …(3) } to match object { …(2) }
- Expected
```

## R2 sendMessage: a Part of unknown kind is numbered

- Bug: `chat/sendMessage.ts`: replaced

```
skipping = !isPartKind(chunk.kind);
        return skipping ? finish() : [...finish(), start(chunk.kind)];
```

with

```
skipping = false;
        return [...finish(), start(chunk.kind)];
```

- Test: `chat/sendMessage.test.ts` -t `kind it does not know` → **RED** (exit 1)

```
× skips a Part of a kind it does not know, keeping later Parts in step 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > skips a Part of a kind it does not know, keeping later Parts in step
Tests  1 failed | 15 skipped (16)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(8) ] to strictly equal [ { type: 'messageSent', …(2) }, …(5) ]
- Expected
```

## R2 sendMessage: deltas of an unknown Part kept

- Bug: `chat/sendMessage.ts`: replaced

```
        if (skipping) {
          return [];
        }

```

with

```

```

- Test: `chat/sendMessage.test.ts` -t `kind it does not know` → **RED** (exit 1)

```
× skips a Part of a kind it does not know, keeping later Parts in step 6ms
FAIL  chat/sendMessage.test.ts > sendMessage > skips a Part of a kind it does not know, keeping later Parts in step
Tests  1 failed | 15 skipped (16)
AssertionError: expected [ { type: 'messageSent', …(2) }, …(8) ] to strictly equal [ { type: 'messageSent', …(2) }, …(5) ]
- Expected
```

## R2 sendMessage: abort listener never removed

- Bug: `chat/sendMessage.ts`: replaced

```
            signal.removeEventListener("abort", onAbort);
```

with

```
            // listener left in place
```

- Test: `chat/sendMessageCleanup.test.ts` -t `` → **RED** (exit 1)

```
× stops listening for Stop once the Reply finishes 4ms
× stops listening for Stop once a cut-off stream ends 1ms
× stops listening for Stop once the Reply fails 0ms
× stops listening for Stop when the caller closes the use-case 0ms
Tests  4 failed (4)
AssertionError: expected 1 to be +0 // Object.is equality
- Expected
AssertionError: expected 1 to be +0 // Object.is equality
```

## Restoration (round 2)

As in round 1: each file was restored from its backup after its run. `md5sum -c` over every `packages/use-cases/chat/*.ts` then passed (RESTORED).
