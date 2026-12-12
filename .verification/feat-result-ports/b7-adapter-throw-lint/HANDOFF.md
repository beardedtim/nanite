# Hand-off notes from b7-adapter-throw-lint

## For b8 (docs sweep): what the `no-adapter-throw` lint does and does not catch

`.biome/no-adapter-throw.grit` matches only `throw` statements (`JsThrowStatement()`) in
`packages/adapters/**`, outside `*.test.ts`, `*.test.tsx`, `http/test/**`, `oidc/testManager.ts` and
`shared/notesRepositorySuite.ts`. It cannot see:

- `Promise.reject(...)`, or a `new Promise` whose executor calls `reject` (probe 13);
- `signal.throwIfAborted()`;
- a callee that throws when its call is not wrapped: `JSON.parse`, `structuredClone`, `Storage`
  methods, `fetch`, SDK calls such as `oidc-client-ts`.

And these comments silence it:

- a file-wide `// biome-ignore-all lint/plugin/no-adapter-throw: ...` (probe 14);
- a plugin-wide `// biome-ignore lint/plugin: ...`, which silences every plugin on that line
  (probe 15).

So the ARCHITECTURE.md Enforcement bullet (currently around lines 489–491) must not claim the
plugin stops an adapter from throwing or rejecting in general. It stops a `throw` statement written
in an adapter without a `biome-ignore lint/plugin/no-adapter-throw` comment; the rest is review.
Evidence: `prove-plugin.log` in this folder.
