# Hand-off: http-notes-contract

## For the follow-up that switches `apps/web` to `httpNotesRepository`

- `createHttpNotesRepository({ baseUrl, fetch? })`. `baseUrl` may be an origin or a path such as
  `/api`; trailing slashes are stripped, and requests go to `${baseUrl}/notes…`. With `/api`, the dev
  proxy must strip `/api`, because the API serves `/notes` at its root.
- `fetch` defaults to the global `fetch` as it is when the repository is created.
- An ID is `encodeURIComponent`-ed into the path. The API takes only lowercase UUIDv7 IDs on `PUT`, so
  notes in localStorage with v4 IDs (from before `uuidv7-ids`) will be refused with
  `Note "<id>" cannot be saved:\n✖ Invalid UUID\n  → at id` (decision 7: they stay on the client).
- `get` resolves `undefined` on **any** 404, including the API's `{"error":"No such route."}`. A wrong
  `baseUrl`, or a dev proxy that does not strip `/api`, makes every `get` find nothing without an
  error (`list` still rejects). The contract test cannot catch this, because its recording `fetch`
  throws on an unmatched route first. Check the wiring with a `list` call, or tell "No such note."
  apart from other 404s if that becomes a problem.
- The IDs `.` and `..` cannot go into a URL path (URL parsing drops them, even as `%2E`), so the
  adapter answers them without a request: `get` finds nothing, `delete` is done, `save` refuses.
- A new client adapter for this API records into the same `used` set in
  `packages/adapters/http/httpNotesRepository.contract.test.ts` (one contract file per API), before the
  file's last test.

## For whoever owns the test tooling

- `process` and other Node globals type-check in `packages/adapters/tsconfig.json` (browser code), and
  in `packages/use-cases`. This is new on `feat/api-service`: on `main` it is a TS2591 error.
  `services-layer` added `@types/node` to the workspace, so pnpm resolves vite's optional
  `@types/node` peer, and vite's `/// <reference types="node" />` reaches every package that
  type-checks a file importing `vitest`. The `"types": []` in the adapters' tsconfig only stops
  `@types/node` from being added on top. A fix the reviewer probed: a source-only tsconfig per browser
  package (`types: []`, excluding tests, the shared suite, `vitest.config.ts` and `http/test`), or
  pinning vite's peer without `@types/node`. It is repo-wide, so it belongs in the plan's Follow-up.
