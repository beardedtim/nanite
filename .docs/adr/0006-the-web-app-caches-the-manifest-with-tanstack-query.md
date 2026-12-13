# The web app caches the Manifest with TanStack Query

The **Manifest** was held by a hand-written provider (`src/state/ManifestStateProvider.tsx`) that re-implemented a per-**User** cache. It had a reducer keyed by User ID, a ticket counter so a stale load's events were ignored, a serial queue so loads never overlapped, and a ref so StrictMode's second effect run did not load again. More API calls are coming, and each would need the same machinery. So the web app now uses TanStack Query (`@tanstack/react-query`) as its cache for data loaded through API ports. The Manifest is the first, and so far the only, query.

The Manifest is one query per User ID (`["manifest", userId]`), enabled only while a User is signed in. Per-User keys replace the keyed reducer and the tickets: a load for an earlier User lands under that User's key, which the provider no longer reads. TanStack shares one in-flight fetch per key, which replaces the queue and the StrictMode ref. "Try again" is the query's `refetch()`. At **Sign out** the provider removes every Manifest query, so no earlier User's Manifest stays in memory, and the same User signing in again loads afresh.

The domain pipeline does not change. The query function runs the `loadManifest` use-case and folds every event through `manifestReducer`, so the reducer still gives each event its meaning, and the shells still read the same app-private `ManifestStore`. A `loaded` result is the query's data. A `failed` result is thrown as a `ManifestLoadFailed` error that carries the reducer's failed state, and the provider shows that state. This fits [ADR 0004](0004-ports-return-a-result-and-only-bugs-throw.md): `ManifestLoadFailed` is thrown only inside the app, to tell TanStack the load failed, and never crosses a port, which still returns every expected failure as a value. Any other query error is a bug in our own code, and the User sees the same "Could not load the app" failure.

The Manifest still loads once per sign-in. The query client's defaults, set only in `src/state/QueryStateProvider.tsx`, turn off automatic retry, refetching on window focus or reconnect, and staleness (`staleTime: Infinity`). They also set `networkMode: "always"`, so an offline browser runs the load and shows "Check your connection" with Try again, instead of TanStack pausing on "Loading…". Each mounted `QueryStateProvider` makes its own client, so every test starts with an empty cache.

TanStack Query is for apps only. A dependency-cruiser rule (`tanstack-query-only-in-apps`) stops packages and services from importing any `@tanstack/*` package. Features and widgets get loaded data through their contracts, as before.

Notes stay on their own provider. In production they live in `localStorage`, not behind the API, and their writes need a serial queue that TanStack does not provide. They move to TanStack Query when they move to the API.

## Considered Options

- **Keep the hand-written provider.** We rejected it: every new API call would need its own tickets, queue and StrictMode guard, and they are easy to get subtly wrong.
- **The Manifest and notes together.** We rejected it for now: notes are not on the network yet, and moving them means reconciling TanStack's cache with `notesReducer` and their serial write queue. That is two to three times the work, for nothing a User would see.
- **A failed load as query data rather than a query error.** We rejected it: the query's error path would then be reachable only by a bug, so no test could cover it. As an error, the existing failure tests run through it.

## Consequences

- A load superseded by Sign out is cancelled in the cache and its result is dropped, but the request itself still runs: the `ManifestApi` port takes no `AbortSignal`. The query function must not read `signal` from its context either, or StrictMode's remount would cancel and repeat the load.
- A load for an earlier User that finishes after a different User has signed in, without a Sign out between, is kept under the earlier User's key and never shown. No test covers this yet, because the in-memory fakes answer with whoever is signed in when they are released.
- Tests that render `ManifestStateProvider` without `App` must wrap it in `QueryStateProvider`, which owns the client and its defaults. Tests never supply their own client.
- A bug outside the use-case that makes the query fail shows the generic failure message. No test covers that path: no port fake can reach it without breaking [`TESTING.md`](../TESTING.md).
