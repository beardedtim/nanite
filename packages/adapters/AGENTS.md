# Adapters

## Slow tests

The contract tests run the client adapters against the real API (`services/api`) on a real
database, the Assistant adapter through the API to the Assistant service, and the Search adapter
through the API to a fake Soren:

- `http/httpNotesRepository.contract.test.ts`: the notes adapter, through the shared notes suite.
- `http/httpManifestApi.contract.test.ts`: the Manifest adapter, with a verifier that accepts one
  known token, and the fake Soren whose sources become the Manifest's Collections.
- `http/httpAssistantApi.contract.test.ts`: the Assistant adapter, on the API whose `assistant` is
  the Assistant service (`services/assistant`) in-process with its fake Model, each service on its
  own database, and whose `soren` is the Search tests' fake, whose sources the API sends with each
  Reply request. `http/httpAssistantApiFeatureCalls.contract.test.ts` streams Feature Calls the
  same way, their args as nested JSON, and `http/httpAssistantApiLibrary.contract.test.ts` streams
  Lookups and a Citation from the Assistant service's library on the fake Soren MCP server
  (`startFakeSoren` and `sorenLibrary`, from the service's `index.ts`).
- `http/httpSearchApi.contract.test.ts` and `http/httpSearchApiFailures.contract.test.ts`: the
  Search adapter, on the API whose `soren` is a fake that answers in Soren's shape
  (`http/test/searchContract.ts`, `http/test/sorenAnswers.ts`), since Soren cannot run in-process
  ([`SOREN_CONTRACT.md`](../../.docs/SOREN_CONTRACT.md)).
- `http/routes.contract.test.ts`: every route the API offers has an owner in
  `http/test/routeOwners.ts`, and every owned route is offered.

Before committing a change to any of these, run `pnpm test:slow` with Docker running, in addition to
`pnpm code-check`, and save its output with the rest of your evidence:

- anything under `http/`, including `http/httpManifestApi.ts`, `http/httpAssistantApi.ts`,
  `http/httpSearchApi.ts` and `http/test/routeOwners.ts`;
- `shared/notesRepositorySuite.ts`, `shared/storedNote.ts`, `shared/accessToken.ts` and
  `shared/sectionIds.ts`;
- the `NotesRepository` port or `Note` in `packages/use-cases/notes/`; the `ManifestApi` port or
  `Manifest` in `packages/use-cases/manifest/`; the `AssistantApi` port, `ReplyRequest`,
  `ReplyChunk` or the Message types in `packages/use-cases/chat/`; and the `SearchApi` port,
  `SearchRequest`, `SearchError` or the Search types (`SearchPage`, `PassageSummary`, `Passage`,
  `PassageRef`, `Collection`, `FilterDefinition`, `FilterValue`, `FacetOption`) in
  `packages/use-cases/search/`. These folders
  have no `AGENTS.md` of their own: the rule follows the contract, not the folder.

The tests start their own database container, so the dev databases are not needed.

When a client adapter needs a route the API does not have, add the route in `services/api` in the
same change, with an entry in `http/test/routeOwners.ts` naming the adapter that owns it. The
contract tests fail until both sides agree: on a route the client uses and the API does not offer,
on a route the API offers and no client owns, and on a route an adapter owns and never uses.

## Adding a Section

A **Section** is named in five places. Add it to each, in this order:

1. `SectionId` in `packages/use-cases/manifest/manifest.ts`.
2. The list in `shared/sectionIds.ts` (`everySectionId`). Until it is added there, the adapters fail
   to compile.
3. The API's `Section.id` union and `manifestFor` in `services/api/src/manifest/manifest.ts`.
4. Its link in `apps/web/src/sections.ts`.
5. Its route in `apps/web/src/routes.tsx`, inside `<AuthedShell section="…">`.

Then run `pnpm test:slow` as well as `pnpm code-check`.

Why: adapters may only import types from `@nanite/use-cases`, so the adapters keep their own list of
known Section IDs, and the API is standalone, so it keeps its own too.
