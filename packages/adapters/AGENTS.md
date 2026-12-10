# Adapters

## Slow tests

The contract test (`http/httpNotesRepository.contract.test.ts`) runs the client adapters against the
real API (`services/api`) on a real database. Before committing a change to any of these, run
`pnpm test:slow` with Docker running, in addition to `pnpm code-check`, and save its output with the
rest of your evidence:

- anything under `http/`;
- `shared/notesRepositorySuite.ts` and `shared/storedNote.ts`;
- the `NotesRepository` port or `Note` in `packages/use-cases/notes/`, which have no `AGENTS.md` of
  their own: the rule follows the contract, not the folder.

The tests start their own database container, so the API's dev database is not needed.

When a client adapter needs a route the API does not have, add the route in `services/api` in the
same change. The contract test fails until both sides agree: on a route the client uses and the API
does not offer, and on a route the API offers and no client uses.
