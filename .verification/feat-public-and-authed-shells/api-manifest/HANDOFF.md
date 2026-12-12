# Hand-off notes

## For `adapters`

- The API now offers `GET /v0/manifest` and no longer offers `GET /v0/hello`. Until a client uses
  `GET /v0/manifest` and `unusedOnPurpose` (with its `GET /v0/hello` entry) goes, the contract test
  `offers no route that no client adapter uses` in `http/httpNotesRepository.contract.test.ts` fails
  with `expected [ 'GET /v0/manifest' ] to strictly equal []` (see `repo-test-slow.log`).
- Wire body, 200: `{ "user": { "id": string, "name": string }, "sections": [{ "id": "notes" }, { "id": "assistant" }] }`.
  401 body: `{ "error": "Sign in to use the API." }`. 500 body: `{ "error": "Something went wrong." }`.
- `User` exported from `@nanite/service-api` is now `{ readonly id: string; readonly name: string }`.
  A `VerifyToken` the contract test passes to `createApi` to accept a token must return both fields.
  `refuseEveryToken` (returns `undefined`) is unchanged and still type-checks (`pnpm code-check` exit 0).
