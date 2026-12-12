# The API service

## Slow tests

Before committing any change under `services/api/`, run `pnpm test:slow` with Docker running, in
addition to `pnpm code-check`, and save its output with the rest of your evidence. The tests start
their own database container, so the dev database is not needed.

When a client adapter needs a route the API does not have, add the route in the same change. The
client adapters' contract test fails until both sides agree. A new route also needs an entry in
`packages/adapters/http/test/routeOwners.ts`, and a use in its owner's contract test (see
`packages/adapters/AGENTS.md`).
