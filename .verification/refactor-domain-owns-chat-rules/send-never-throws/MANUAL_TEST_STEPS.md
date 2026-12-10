# Manual test steps: `sendMessage` never throws once its Reply has started

No UI changes: this node only changes the `sendMessage` use-case. Each step runs the real code
through Vitest.

## Setup

```sh
cd <the checkout holding this node's commit>
pnpm install
```

## Steps

1. Run `timeout 300 pnpm --filter @nanite/use-cases exec vitest run chat/sendMessageFailure.test.ts -t "something goes wrong"`
   **Expect:** exit code 0; four tests pass: "fails, not throws, when something goes wrong as the
   Reply starts", "fails with the text so far, closing open Parts, when something goes wrong
   mid-Part", "carries on, not throws, when something goes wrong as the Reply ends", "keeps how the
   Reply ended when something goes wrong after its ending".
2. Run `timeout 300 pnpm --filter @nanite/use-cases exec vitest run chat/sendMessageStop.test.ts -t "Stops, not fails"`
   **Expect:** exit code 0; one test passes: "Stops, not fails, when something goes wrong after the abort".
3. Run `timeout 300 pnpm --filter @nanite/use-cases exec vitest run chat/sendMessage`
   **Expect:** exit code 0; "Test Files 4 passed (4)", "Tests 37 passed (37)" (32 existing + 5 new).
4. Run `git diff main -- packages/use-cases/chat/sendMessage.test.ts packages/use-cases/chat/sendMessageCleanup.test.ts; git diff main -- 'packages/use-cases/chat/sendMessage*.test.ts' | grep -c '^-[^-]'`
   **Expect:** the first prints nothing, the second prints `0` (no existing test line removed or changed).

## Not covered

- A `throw()` delivered at `messageSent` still propagates (out of scope, by design).
- `return()` abandons the Reply without an ending event (documented, not tested here).
- The app (`useConversationsState`) is unchanged and still has its own `catch`; removing it is node
  `prepare-message`.
