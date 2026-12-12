# Hand-off notes from b5-identity-result

## For b7 (no-adapter-throw lint)

- The identity adapters have no `throw` statement left outside tests: `oidc/oidcIdentity.ts`,
  `oidc/toSignedInUser.ts` and `memory/inMemoryIdentity.ts` return `err` for every expected
  failure. They need no `biome-ignore`.
- `packages/adapters/oidc/testManager.ts` is new **test support** (the fake `OidcManager`), not a
  `*.test.ts` file. It has no `throw` today, so the lint passes on it either way. If the lint's
  test exclusion is by `*.test.ts`, keep it that way or add this file. `tsconfig.source.json`
  includes it (it imports no Vitest), which is fine.

## For b8 (docs sweep)

- The DAG row's observable "says it was incomplete" doesn't match the app: `signOutIncomplete` is
  reduced to signed out with **no** message (`sessionReducer`, pinned by
  `apps/web/test/signing-in.test.tsx`). If a message is wanted, that is a new wording change (out
  of scope per D4), not a doc fix.
- `IdentityError` is exported from `@nanite/use-cases` and documented next to the port in
  `packages/use-cases/identity/ports.ts`.

## For the orchestrator (merging with b3/b4)

- `packages/use-cases/index.ts`: this node changes only the identity `ports` export line to
  `export type { Identity, IdentityError, IdentityPorts } from "./identity/ports";` (formatted over
  five lines). b3 and b4 edit other lines of the same file; a conflict, if any, is adjacent lines
  only.

## For whoever words messages per `kind` (after D4)

- `oidc/oidcIdentity.ts` maps callback errors by **message**, not class: an `ErrorResponse`, or
  one of "No state in response", "No matching state found in storage", "State does not match",
  "Expected code in response", is `rejected`. Only the first two messages are pinned by tests on
  the real library (`oidcManager.test.ts`); the other two and `ErrorResponse` are tested with
  constructed errors. Every other library error falls to `unavailable`, including nonce,
  authority or client_id mismatch, `invalid request_type in state`, and a UserInfo `sub` that
  doesn't match the ID token. Check these before giving `rejected` and `unavailable` different
  wording, and re-check the messages when oidc-client-ts is upgraded.
