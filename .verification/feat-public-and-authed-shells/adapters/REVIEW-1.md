# Review 1: adapters

VERDICT: CHANGES REQUESTED

The one change requested is small (about 4 lines). Every criterion passes as written.

## Criteria (my own runs, in the worktree, under `timeout`, unpiped)

- A2: PASS. `grep -rn "v0/hello" services packages apps '--include=*.ts' '--include=*.tsx'` printed nothing and exited 1.
- A3: PASS. `pnpm test:slow` exited 0: api had 5 files and 50 tests, adapters had 3 files and 37 tests. The
  `httpManifestApi` contract file covers every case in the criterion: loaded; no token, with no
  request sent; a refused token; a 500; a rejecting `fetch`; a non-JSON body; a schema failure;
  unknown IDs dropped.
- A4: PASS. I ran `a4-route-probes.sh` in a `mktemp -d` copy of the worktree. With `GET /v0/unused`
  added, the run exited 1 at `routes.contract.test.ts › offers no route that no client adapter owns`
  with `expected [ 'GET /v0/unused' ] to strictly equal []`. With `/v0/manifests`, it failed with
  `Error: the client uses a route the API does not offer: GET /v0/manifests`. `cmp` confirmed both
  files were restored.
- A6: PASS. `pnpm --filter @nanite/adapters test` exited 0 with 164 tests in 14 files. The verbose run lists
  all 6 `createOidcAccessToken` tests: the stored token, `undefined` for no User, an expired token,
  and a rejecting `getUser`, plus two extra tests.
- A22: PASS. The same run includes all 13 `createInMemoryManifestApi` tests, covering every item in the
  criterion.
- A23: PASS. The Bearer token is proved by a verifier that accepts only `alice-access-token`. Red #16
  shows that changing the scheme turns the test red. For `http://api.test//`, the recorded URL is
  exactly `http://api.test/v0/manifest`. A repeated Section keeps its first place.

`pnpm code-check` also exited 0. I checked its output and it has no warnings.

## Findings

### should-fix

1. `packages/adapters/http/httpManifestApi.ts:18-21` and `packages/adapters/memory/inMemoryManifestApi.ts:11`:
   neither list of known Section IDs is checked for completeness.
   - **The defect.** `satisfies readonly SectionId[]` (and the `readonly SectionId[]` annotation in
     the in-memory adapter) checks only that each listed ID is a `SectionId`. It does not check that
     every `SectionId` is listed.
   - **What I ran.** In a scratch copy, I added `"calendar"` to `SectionId` in
     `packages/use-cases/manifest/manifest.ts`. Then `tsc --noEmit -p packages/adapters` compiled with
     no errors.
   - **How it fails.** A later change adds a `calendar` Section to the domain, the API and the
     router. The HTTP adapter drops `{ "id": "calendar" }` as unknown, so real Users never see the
     link. No test catches this. The app tests use the in-memory fake, and its `everySection` list
     has the same gap, so the fake never offers `calendar` either.
   - **The fix.** It is cheap, so the check is warranted. The plan's `satisfies` is a floor, not a
     ceiling. I appended this to `httpManifestApi.ts` in the scratch copy:
     ```ts
     // Fails to compile when SectionId gains an ID the list above lacks.
     type UnlistedSectionId = Exclude<SectionId, (typeof knownSectionIds)[number]>;
     const everySectionListed: [UnlistedSectionId] extends [never] ? true : UnlistedSectionId = true;
     ```
     With it, the build fails with `error TS2322: Type 'true' is not assignable to type '"calendar"'`.
     Do the same for `everySection` in the in-memory adapter (declare it `as const` first). Another
     way to get the check is a `Record<SectionId, …>` keyed object. After the fix, the HANDOFF note
     "a new `SectionId` the adapter does not list would be dropped silently" can say the compiler
     catches it.

### nit

None.

## Recorded deviations

- **`http/responses.ts`**: sound. The code moved without changes. The rename of `describe` to
  `describeCause` also stops it shadowing Vitest's `describe` name. The notes contract tests pass
  unchanged (22 tests, part of the 37).
- **`offered` exported from `http/test/contract.ts`**: sound. postgres.js connects lazily, so
  importing the module opens no connection. All three contract files read the same route table.
- **In-memory reads `currentUser`/`failing` when a held load answers**: sound. This matches the real
  API, which reads the User when it serves the request, and a test pins it ("answers what holds when
  it is released"). The HANDOFF tells web-shells about it.
- **`calls` is a live getter**: sound, and needed for the A11 and A18 checks that read `calls` after
  some action. The HANDOFF warns that destructuring the object freezes the value.
- **Extra tests**: each guards a real behaviour. The extra tests are a body that fails while it is
  read, a token read fresh on each call, a token that never expires, the real `UserManager`, and
  fields the adapter does not read. Each one appears in red-tests.md.
- **`detail` texts**: clear, and they use the glossary terms (User, Manifest).
- **Stand-in `fetch`**: sound. The API never sends these answers, and the notes contract file sets
  the same precedent. These tests sit in their own `describe`, and the comment explains why.

## Checked and found sound

- Layering: adapters import only types from `@nanite/use-cases`. `check:deps` passes.
- `createHttpManifestApi`:
  - No token means no request is sent.
  - A 401 gives `unauthorized`, and any other non-2xx gives `unavailable` with the API's error text.
  - A rejected `fetch` and a body that fails while it is read both give `unavailable`.
  - A non-JSON body and a schema failure both give `unreadable`.
  - The schema allows fields it does not name, as the plan says.
  - Removing duplicates with a Set keeps each ID in its first place.
- `createOidcAccessToken` reads `getUser` on every call, and gives `undefined` for `null`, for
  `expired === true` and when `getUser` rejects. `expired: undefined` (a token that never expires)
  still returns the token.
- In-memory API:
  - The order of answers is failing, then fixed, then `currentUser`, then the test User.
  - It copies the Manifest in and out.
  - `release()` answers every waiting load and every later one.
- Route ownership:
  - `routes.contract.test.ts` checks the map against the API in both directions.
  - Each adapter file ends with "uses every route it owns", and the warning comment about running
    the file with `-t` is kept.
  - `unusedOnPurpose` is gone.
- Exports in `index.ts` match the plan.
- Red tests: I reproduced #24 (Set replaced by `Array.from`), #7 (signed out answers the test User)
  and #12 (`holding = false` removed). Each went red for the right reason, and `cmp` confirmed each
  file was restored.
- Manual steps: I ran steps 1 (the demo output matches **Expect** line by line), 2, 3, 4 and 6 as
  written, and each matched. The saved scripts contain no absolute paths outside the repo.
- HANDOFF.md:
  - It gives web-shells the full in-memory API, the getter caveat, and building one manager to share
    between `createOidcIdentity` and `createOidcAccessToken`.
  - It gives docs the contract layout, `routeOwners`, the new helper files, and the outdated
    `AGENTS.md`. With that, the docs node can satisfy A17's `routeOwners` grep.
- SUMMARY.md claims only what its logs show. It lists the completeness gap under Unverified.
- I made no edits to the worktree: `git status` was unchanged after the review. The scratch copy is
  deleted, and no process I started is still running.
