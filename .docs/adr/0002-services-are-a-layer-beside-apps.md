# Services are a standalone layer beside apps, and the client's contract test decides their routes

A **service** (`services/<name>`, named `@nanite/service-<name>`) is a server process such as the API, which holds the notes in Postgres. It is not an app. An app wires the React tree: it provides contracts, holds state containers and connects adapters to use-case ports. A service has no tree, no contracts and no state containers, so none of the app rules fit it. Services are **standalone**: a service imports no `@nanite/*` package, not even `lib`, and nothing imports a service at runtime. The client reaches it through a use-case port, and an adapter in `@nanite/adapters` implements that port over HTTP. The adapter's **contract test** runs the shared port suite against the real service on a real database. It fails when the client uses a route the service does not offer, and when the service offers a route no client uses. So the client's needs decide which routes exist.

ADR 0001 already calls the **Assistant** "a separate service". This is the same idea: the Assistant will be a member of this layer.

## Considered Options

- **An app in `apps/api`.** We rejected it: the app rules (contracts, screens, wiring adapters to ports) would not fit a server, and an app may import every layer, which would let domain code leak into the server.
- **A shared contract package** (tRPC, or a route schema that both sides import). We rejected it: it couples the client and the service at build time. The use-case port already states what the client needs, and the contract test proves that both sides agree.

## Consequences

- A service copies the little it needs rather than import it. Its wire schemas are its own, and the client adapter has its own schemas for what it reads.
- The contract test needs Docker, so it is a slow test (`pnpm test:slow`), not part of `pnpm code-check`. A change can pass `code-check` and still break the contract, which is why the nearest `AGENTS.md` says when to run the slow tests.
