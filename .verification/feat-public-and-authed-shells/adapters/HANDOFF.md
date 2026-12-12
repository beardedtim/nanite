# Hand-off notes

## For `web-shells`

All of these come from `@nanite/adapters` (public entry `packages/adapters/index.ts`).

- `createInMemoryManifestApi(options?: InMemoryManifestOptions): InMemoryManifestApi`
  - `InMemoryManifestOptions`: `{ currentUser?: () => SignedInUser | undefined; manifest?: Manifest; failing?: ManifestError["kind"]; holding?: boolean }` (all readonly).
  - `InMemoryManifestApi extends ManifestApi`: `load()`, plus `readonly calls: number`, `release(): void`, `succeed(): void`.
  - What `load` answers, decided **when it answers** (after `release()` if held), in this order:
    `failing` set → `err({ kind: failing, detail: "load failed (in-memory Manifest told to fail)" })`;
    else `manifest` given → a copy of it (wins over `currentUser`);
    else `currentUser` given → `{ user: { id, name }, sections: ["notes", "assistant"] }` for the User it
    returns, or `err({ kind: "unauthorized", detail: "No User is signed in." })` while it returns `undefined`;
    else the test User `{ id: "user-test", name: "test" }` with `["notes", "assistant"]` (the same User
    the plan gives `renderApp`'s default identity).
  - `calls` counts every `load`, held and failed ones included, from the moment it is called. It is a
    **getter**: read `manifest.calls` when asserting; destructuring or spreading the object freezes it.
  - `holding: true` holds every load until `release()`; after that, later loads answer at once.
    `succeed()` clears `failing` for every later answer, including loads still held.
  - Plan wiring: `createInMemoryManifestApi({ currentUser: identity.currentUser })` names whoever the
    in-memory identity has signed in.
- A new `SectionId` will not compile in `@nanite/adapters` until it is added to `everySectionId` in
  `packages/adapters/shared/sectionIds.ts`; the in-memory fake then offers it by default.
- `createHttpManifestApi({ baseUrl, accessToken, fetch? }: HttpManifestOptions): ManifestApi`
  - `HttpManifestOptions`: `{ readonly baseUrl: string; readonly accessToken: AccessTokenSource; readonly fetch?: typeof fetch }`.
  - Sends `GET ${baseUrl}/v0/manifest` (trailing slashes on `baseUrl` dropped) with
    `authorization: Bearer <token>`. No token → `unauthorized` and no request.
- `createOidcAccessToken(manager: OidcManager): AccessTokenSource`, where
  `AccessTokenSource = () => Promise<string | undefined>`. It reads `manager.getUser()` on every call
  (so a renewed token is picked up), and resolves `undefined` for no User, an expired token, or a
  `getUser` that rejects. `main.tsx` builds the manager inline inside `createOidcIdentity(...)` today:
  build it once with `createOidcManager(...)` and pass the **same** manager to both
  `createOidcIdentity` and `createOidcAccessToken`.
- `OidcUser` now requires `access_token: string`. Nothing in `apps/web` constructs one (checked with
  grep), so this needs no change there.

## For `docs`

- Contract test files (all run by `pnpm test:slow`, `contract` project):
  - `packages/adapters/http/httpNotesRepository.contract.test.ts`: the notes adapter (shared suite plus
    API-only answers); ends with `httpNotesRepository and the API › uses every route it owns`.
  - `packages/adapters/http/httpManifestApi.contract.test.ts`: the Manifest adapter against the real API
    in process, with a verifier that accepts one known token; ends with
    `httpManifestApi and the API › uses every route it owns`.
  - `packages/adapters/http/routes.contract.test.ts`: `offers no route that no client adapter owns` and
    `offers every route a client adapter owns`.
- Shared support in `packages/adapters/http/test/`:
  - `contract.ts`: `offeredRoutes(routes)`, `offered` (every route the API offers, read from an API that
    serves no request), `matches`, `recording(api, routes, seen)` (fails the test, naming the request, for
    a route the API does not offer: "the client uses a route the API does not offer: …"), `failingOnLog()`.
  - `routeOwners.ts`: `type RouteOwner = "notes" | "manifest"`, `routeOwners` (a map from each offered
    route, `"METHOD /path/:param"`, to its owning adapter: `GET /notes`, `GET /notes/:id`,
    `PUT /notes/:id`, `DELETE /notes/:id` → `notes`; `GET /v0/manifest` → `manifest`), and
    `routesOwnedBy(owner)`. A new route needs an entry here and a test in its owner's contract file that uses it.
  - `database.ts`, `globalSetup.ts`: unchanged.
- `unusedOnPurpose` is gone; there is no exception list any more.
- New shared HTTP helpers in `packages/adapters/http/responses.ts` (`errorText`, `describeCause`,
  `apiRoot`), used by both HTTP adapters. `shared/accessToken.ts` (`AccessTokenSource`) is new. For the
  `AGENTS.md` slow-test path list: `http/**` already covers the new HTTP files; the `ManifestApi` port
  and `Manifest` in `packages/use-cases/manifest/` are now a contract the Manifest contract test pins,
  as `NotesRepository`/`Note` are for notes.
- Both Manifest adapters read one list of known Section IDs, `everySectionId` in
  `packages/adapters/shared/sectionIds.ts` (not exported from the package). It is checked against
  `SectionId` both ways: an ID that is not a `SectionId` fails `satisfies`, and a `SectionId` the list
  leaves out fails to compile, naming the missing ID (`section-list-probe.log`). Adding a Section
  therefore means: add it to `SectionId`, then to this list, then to the API's `manifestFor`.
