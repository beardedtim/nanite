# Ports return a Result for expected failures, and only bugs throw

Adapters threw for ordinary failures, such as a request that failed or a server that answered 500. Every use-case then wrapped its port calls in `try/catch`. That `catch` could not tell an outage from a bug in our own code, and a port's type said nothing about how it fails. So every **port** method now returns `Result<T, E>` from `@nanite/lib`, and never throws or rejects for an **expected failure**, meaning anything the world outside our code can cause: the network is down, a status is not 2xx, a body fails its schema, storage is full, the provider is unreachable, input is refused. `E` is plain data, a union told apart by `kind` and declared next to the port, so a use-case can `switch` on what went wrong and the type checker flags a `kind` nobody handles. A throw, a rejection, or a stream that rejects mid-iteration now means a bug, and only the use-case's safety net catches it.

## Considered Options

- **Throwing, as before.** We rejected it for the reasons above: failures you can expect and bugs arrived in the same `catch`, and nothing in a port's type said how it fails.
- **A Result library** (neverthrow, true-myth, Effect). We rejected it: `lib` must stay light on dependencies, and a plain union narrows with `if (result.ok)`, so there are no chaining methods to learn. `lib` exports only `Result`, `ok` and `err`. It has no `unwrap`, because `unwrap` throws and would bring the throw back.
- **One `Result` shared with services.** We rejected it: under ADR 0002 a service imports no `@nanite/*` package, not even `lib`. A service that wants a Result writes its own.

## Consequences

- "Not found" is not a failure. A port answers it with `ok(undefined)`, and `err` means only that the port could not do what it was asked.
- A port that returns a stream (`AssistantApi.reply`) has no single value to wrap. It reports an expected failure as a final `{ type: "failed", error }` item, and nothing comes after it. When the caller aborts, the stream just ends: a Stop is not a failure, so an adapter wrapping `fetch` must not let its `AbortError` reject the stream.
- The synchronous `prepareXxx` step of a use-case is not a port, but it returns `Result<Prepared, Refusal>` too, so the codebase has one success-or-failure shape.
- An adapter may still throw at a real bug site, but only with a `biome-ignore` comment saying why it is a bug. A GritQL plugin flags every other `throw` statement in the adapters, outside their tests. It cannot see a rejection, or a library call that throws, so review still has to.
