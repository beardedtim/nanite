# Architecture

These are the rules for how the code in `nanite` fits together. They are rules, not suggestions:
when code and this document disagree, the code is wrong. Each rule is followed by the reason for it,
so you can apply its intent to cases the rule does not name.

The design is hexagonal. The **domain** (use-cases) sits at the centre and drives everything else.
React UI is built in layers that know nothing about how they are wired, and **apps** do all the wiring.
**Services** are server processes that run beside the apps. They stand alone, and the client reaches
them through a port and an adapter.

[`ARCH_DIAGRAMS.md`](ARCH_DIAGRAMS.md) draws these rules as diagrams.

## Layers at a glance

| Layer      | Package              | One-line purpose                                                                                  |
| ---------- | -------------------- | ------------------------------------------------------------------------------------------------- |
| lib        | `@nanite/lib`        | Small shared helpers with no knowledge of the app.                                                |
| components | `@nanite/components` | Domain-agnostic React building blocks.                                                            |
| use-cases  | `@nanite/use-cases`  | Business logic, ports, events, commands, and reducers. No React.                                  |
| adapters   | `@nanite/adapters`   | Implementations of the ports declared by use-cases.                                               |
| widgets    | `@nanite/widgets`    | Components composed with internal state and a declared context.                                   |
| features   | `@nanite/features`   | Widgets and components grouped into a unit of value, whose layer provides its widgets' contracts. |
| apps       | `apps/<name>`        | Inject the right context into the tree: auth, routing, state, wiring.                             |
| services   | `services/<name>`    | Standalone server processes (the API, the Assistant). Reached over HTTP, never imported.          |

## Import matrix

Read across: may the row layer import the column layer?

| ↓ imports →    | lib | components | use-cases | adapters | widgets | features | apps | services |
| -------------- | --- | ---------- | --------- | -------- | ------- | -------- | ---- | -------- |
| **lib**        | ✅  | ❌         | ❌        | ❌       | ❌      | ❌       | ❌   | ❌       |
| **components** | ✅  | ✅         | ❌        | ❌       | ❌      | ❌       | ❌   | ❌       |
| **use-cases**  | ✅  | ❌         | ✅        | ❌       | ❌      | ❌       | ❌   | ❌       |
| **adapters**   | ✅  | ❌         | 🔷        | ✅       | ❌      | ❌       | ❌   | 🧪       |
| **widgets**    | ✅  | ✅         | 🔷        | ❌       | ❌      | ❌       | ❌   | ❌       |
| **features**   | ✅  | ✅         | 🔷        | ❌       | ✅      | ❌       | ❌   | ❌       |
| **apps**       | ✅  | ✅         | ✅        | ✅       | ✅      | ✅       | ❌   | ❌       |
| **services**   | ❌  | ❌         | ❌        | ❌       | ❌      | ❌       | ❌   | ❌       |

- ✅ allowed
- ❌ forbidden
- 🔷 **type-only** (`import type`). Value imports are forbidden.
- 🧪 **contract tests only**: `packages/adapters/**/*.contract.test.ts` and
  `packages/adapters/http/test/**`, with the service as a `devDependency`. Adapter code never imports
  a service.

Within a layer: components may import other components, use-cases may import other use-cases, and
adapters may share code with each other. Widgets **must not** import other widgets, and features
**must not** import other features. Composing widgets is a feature's job, and composing features is
an app's job. Apps never import other apps, and services never import other services.

Why: each layer is a flat set of independent units. Anything that needs two units together belongs
to the layer above.

## Repository layout

```
packages/
  lib/
  components/
  use-cases/
  adapters/
  widgets/
  features/
apps/
  <name>/
    src/
      main.tsx      # entry: builds the adapters and renders `App`
      routes.tsx    # route table: path → shell and screen
      shell/        # the shells: persistent chrome around the screens
      screens/      # one folder per screen
services/
  <name>/
    index.ts        # public entry, for the client adapters' contract tests only
    src/            # the server: routes, wire schemas, storage
    migrations/     # its database's schema, as ordered SQL files
    test/           # slow tests against a real database
```

- Every directory above is a pnpm workspace package named `@nanite/<layer>`. Apps are named
  `@nanite/app-<name>`, and services `@nanite/service-<name>`.
- Each package exposes **one public entry**, `index.ts`. Importing any other path inside another
  package (a deep import) is forbidden.
- A package's `package.json` dependencies **are** its import allowlist. If a layer may not import
  something, it must not be listed as a dependency.

Why: package boundaries make an import of an unlisted workspace package fail to resolve, not only
fail lint. A single entry point keeps each package's public surface deliberate.

## Third-party packages

- The pnpm **catalog** in `pnpm-workspace.yaml` is the only source of approved third-party packages
  and their versions. Every third-party dependency in every package **must** use the `catalog:`
  protocol (or a named catalog, `catalog:<name>`).
- One exception: a version a tool needs only for itself may be pinned in `packageExtensions` in
  `pnpm-workspace.yaml`, the same file as the catalog, with a comment saying why. Today that's
  dependency-cruiser's TypeScript 6.0.3.
- Being in the catalog does not make a package usable everywhere. Each layer may use only the catalog
  entries its rules allow:

| Layer      | May use                                                           |
| ---------- | ----------------------------------------------------------------- |
| lib        | Small, dependency-light utilities. No React, no IO.               |
| components | `react` and UI/styling libraries.                                 |
| use-cases  | Pure libraries (for example, validation). No React, no UI, no IO. |
| adapters   | IO libraries (HTTP clients, storage, SDKs). No React.             |
| widgets    | `react` and UI/styling libraries.                                 |
| features   | `react` and UI/styling libraries.                                 |
| apps       | Anything in the catalog.                                          |
| services   | Server and database libraries, and any entry that is not UI.      |

Validation uses `zod`, the catalog's only validation library, in any layer that validates; adapters
own the schemas for data they read from IO and type them against the domain types.

Server and database libraries (`hono`, `@hono/*`, `postgres`) belong to services, and so does
OpenTelemetry (`@opentelemetry/*`), which instruments them. Testcontainers
belongs to slow tests: a service's own, and the client adapters' contract tests, which may also use
`postgres`.

Why: one place to approve and pin dependencies, plus per-layer limits so that, for example, an HTTP
client can never end up inside a component.

## Context contracts

Widgets and features get what they need from props or from a **context they declare themselves**.
The consumer owns the contract, and an ancestor is responsible for providing it. Recorded in
[ADR 0013](adr/0013-contracts-are-provided-by-any-ancestor-and-split-into-state-and-actions.md).

Each contract comes in two halves, the state contract and the actions, each in its own context and
set by a provider:

- **State contract** (`XxxContract`): the data a unit reads. It changes often. Any member the unit
  calls **during render** is state, even if it is a function (`resolveCitation`).
- **Actions** (`XxxActions`): functions the unit calls only from event handlers and effects, never
  during render. Their identity never changes while their provider stays mounted.
- **Provider**: any element rendering `<XxxContext value>` or `<XxxActionsContext value>`.

A widget or feature that needs context **must** export exactly these six things:

```ts
// The state: what the consumer reads, and nothing more.
export interface ChatContract {
  readonly messages: readonly Message[]; // `Message` is `import type`d from @nanite/use-cases
  readonly status: ConversationStatus;
  readonly lifecycle: ConversationLifecycle;
  // Called during render, so it is state. `describeFeatureCall` is too.
  readonly resolveCitation: (id: string) => LookupPassage | undefined;
}

// The actions: called only from handlers and effects. Members are properties, not methods,
// per Biome's useConsistentMethodSignatures.
export interface ChatActions {
  readonly send: (text: string) => boolean;
  readonly stop: () => void;
  readonly openCitation: (passage: LookupPassage) => void;
}

// The React contexts. No default value.
export const ChatContext = createContext<ChatContract | null>(null);
export const ChatActionsContext = createContext<ChatActions | null>(null);

// The accessors. Each throws when its provider is missing.
export function useChat(): ChatContract {
  const value = use(ChatContext);
  if (value === null) {
    throw new Error("useChat must be used inside a <ChatContext> provider");
  }
  return value;
}

export function useChatActions(): ChatActions {
  const value = use(ChatActionsContext);
  if (value === null) {
    throw new Error(
      "useChatActions must be used inside a <ChatActionsContext> provider",
    );
  }
  return value;
}
```

Rules:

1. Name them `XxxContract`, `XxxContext`, `useXxx()`, `XxxActions`, `XxxActionsContext` and
   `useXxxActions()`. A unit with no actions exports only the first three; one with no state only
   the last three.
2. Each context **must not** have a usable default value. Each accessor **must** throw when its
   provider is missing: `"useXxx must be used inside a <XxxContext> provider"` and
   `"useXxxActions must be used inside a <XxxActionsContext> provider"`.
3. **A contract is provided by any ancestor in the layer that owns it**, and the
   **nearest provider wins**. Apps (App, routes, shells, screens and their components) provide
   feature contracts. Features provide their widgets' contracts, adapting from their own as needed.
   An app never provides a widget's contract. A unit's state and actions may be provided at
   different levels.
4. To re-wire a region, wrap it in a new provider. To replace one action and keep the rest, the
   wrapping parent reads the outer value and spreads it:
   `useStableActions({ ...useChatActions(), openCitation })`.
5. In production code, every value passed to an `XxxActionsContext` comes from `useStableActions`
   (from `@nanite/components`): called in the providing component, or in a hook of the same package
   that the component calls (such as `useSearchContract`). Tests, test helpers (`test*.tsx`) and
   fake parents (`Fake*Parent.tsx`) may pass plain recording fakes.
6. Navigation, identity and use-case calls reach features **only** as contract members, now actions
   (`navigate(to)`, `signOut()`, `send(text)`). Features and widgets never import a router, an auth
   library, an adapter or a state store.

Units read what they use: a unit that reads only actions calls only `useXxxActions()`. Features
build their widgets' actions from their own actions (and local state) with `useStableActions`.

Why: the contract is still the seam, and still owned by its consumer. Tests and mocks provide a
fake contract one level down, and one feature can run under different apps (web, agent harness,
tests) unchanged. A missing provider fails loudly instead of rendering wrong data quietly. The
owning layer still bounds the ripple of a contract change: a widget's contract change reaches the
features that use it and no further. Actions are split out because they are what parents most often
provide high up and override, and because their identity is stable, a consumer that only reads
actions never re-renders for a state change.

## Layers

### lib — `@nanite/lib`

Small, generic helpers, such as `Result`.

**MUST**

- Be usable by any layer.
- Export `Result<T, E>` (`{ readonly ok: true; readonly value: T } | { readonly ok: false; readonly
error: E }`) and its constructors `ok(value)` and `err(error)`. `ok()` with no argument makes a
  `Result<void, E>`. These are the only Result helpers. There is no `unwrap`: it would throw (see
  [Ports and failures](#ports-and-failures)).

**MUST NOT**

- Import any other `@nanite/*` package.
- Contain React, IO, or domain knowledge.

Why: lib sits below everything, so anything it imports becomes reachable from everywhere.

### components — `@nanite/components`

Domain-agnostic React building blocks that can be mixed and matched anywhere in the application.

**MAY**

- Import `react`, other components, `lib`, and approved UI/styling catalog packages.
- Hold **local, UI-only** state: `useState`, `useRef`, `useId`, `useReducer` for interaction
  mechanics such as an open dropdown or a focused item.
- Export generic React hooks with no domain knowledge, such as `useStableActions`, which gives a
  contract's actions an identity that lasts as long as the component that calls it.

**MUST NOT**

- Import from `use-cases`, not even types. Components describe UI, not domain:
  `<Price amount currency />`, not `<OrderTotal order />`.
- Consume context.
- Perform IO, or run effects that perform IO.
- Hold data that outlives the component.

Why: the rule is "no knowledge of the app," not "no hooks." A component that knows nothing about
the app can be reused anywhere and needs nothing but props to render.

### use-cases — `@nanite/use-cases`

The domain: how the business delivers value. It defines the shapes every other layer follows.

**MUST**

- Contain no React and import nothing from any UI layer.
- Declare the **ports** (interfaces such as `OrderRepository`, `AssistantApi`, `Clock`) that its
  use-cases need, next to the use-cases that use them. A port that can fail declares its failures
  and returns a `Result` (see [Ports and failures](#ports-and-failures)).
- Receive every dependency as an argument. A use-case never imports an adapter or IO library.
- Define its **events** as discriminated unions, next to the use-cases that produce them.
- Define the **reducers** `(state, event) => state` that give events their meaning, as pure
  functions.

**Shape of a use-case**

- Pure computation (validation, pricing, formatting) is a plain synchronous function.
- Anything with IO or progress is an **async generator** that yields events and returns its result:

  ```ts
  export async function* askAssistant(
    input: AskAssistantInput,
    ports: { assistant: AssistantApi },
  ): AsyncGenerator<AssistantEvent, AssistantResult> {
    // yield events as they arrive; return the final result
  }
  ```

  An effectful use-case **never throws** from its own work: every failure, expected or not, is
  reported as an event, and the generator still returns its result. Apps therefore consume events
  with `next()` and no `catch`. (A `throw()` the caller delivers into the generator is covered only
  where the use-case says so.)

  Callers cancel through an `AbortSignal` passed in the ports, and the use-case then ends with its
  own event or, where the use-case says so, with no further event: a request superseded by a newer
  one, as in Search, is not a failure and changes nothing. A use-case that takes no signal cannot be
  cancelled. Calling `return()` on the generator abandons it without that event and may leave state
  mid-operation.

  When the caller must know at once whether an action was accepted (for example, to clear an input
  only when a Message was sent), split the use-case in two. A synchronous `prepareXxx` checks the
  input, draws IDs and times, and returns `Result<Prepared, Refusal>`. It never throws; a port
  failure is one of its refusals. The async generator then takes the prepared value.

**MAY**

- Import other use-cases, `lib`, and pure catalog packages.

Why: the domain drives everything. Ports keep it testable with fakes and independent of
technology. Every effectful use-case uses one streaming shape, so apps consume all of them the same
way. Events streamed from an external API or LLM agent are how agents drive the app.

#### Ports and failures

A port reports every **expected failure** as a value, and throws only for a bug. Recorded in
[ADR 0004](adr/0004-ports-return-a-result-and-only-bugs-throw.md).

- An expected failure is anything the world outside our code can cause: the network is down, a
  status is not 2xx, a body fails its schema, storage is full, a provider is unreachable, input is
  refused.
- A port method returns `Result<T, E>`, or `Promise<Result<T, E>>`. That promise never rejects for
  an expected failure.
- `E` is plain data, never an `Error`: a union told apart by `kind`, declared next to the port
  (`{ kind: "unreachable" } | { kind: "rejected"; reason: string }`). It may carry a free-text
  `detail` for logs.
- Absence is a value, not a failure. "No note has this ID" is `ok(undefined)`, and removing a
  missing note is `ok()`. `err` means the port could not do what it was asked.
- A port that returns a stream reports an expected failure as a final `{ type: "failed", error: E }`
  item, with nothing after it.
- A throw, a rejected promise, or a stream that rejects mid-iteration means a bug: one of our own
  invariants is broken. The use-case's safety net reports it as an unexpected failure, so the
  use-case still never throws.

Use-cases branch on `result.ok` and `error.kind`. They do not `try/catch` around a port call to
handle an expected failure. A use-case with no safety-net wrapper (`prepareMessage`, the stream in
`sendMessage`) may `catch` only as its bug net: a throw or rejection there is a bug, never an
expected failure.

Why: a `catch` cannot tell an outage from a bug, and a port that throws says nothing in its type
about how it fails. As values, failures are part of the port, so the type checker makes each
use-case handle them, and a use-case can tell the User what actually went wrong.

### adapters — `@nanite/adapters`

Implementations of the ports declared in use-cases, organized in folders by technology
(`http/`, `storage/`, …).

**MAY**

- Import **types** from `use-cases` (to implement ports), plus `lib` and IO catalog packages.

**MUST**

- Return every expected failure as an `err` of the port's error type (see
  [Ports and failures](#ports-and-failures)). This includes failures from the libraries they wrap:
  a `fetch` that rejects, an SDK that throws, a body that fails its schema.

**MUST NOT**

- Contain React or business rules.
- Be imported by anything other than apps.
- Throw, except where one of our own invariants is broken. Such a site carries a
  `// biome-ignore lint/plugin/no-adapter-throw: <why this is a bug>` comment.

Why: adapters are the outer ring of the hexagon. Only apps choose which adapter fills which port.
If one technology's dependencies grow heavy, its folder can become its own package.

### widgets — `@nanite/widgets`

Components composed into something with internal state and a declared context.

**MAY**

- Import components, `lib`, approved UI/styling catalog packages, and **types only** from
  `use-cases`.
- Hold internal state.
- Define custom hooks, which stay **private** to the widget. The exceptions are the exported
  `useXxx` and `useXxxActions` contract accessors.
- Declare and consume its own context contract (see [Context contracts](#context-contracts)).

**MUST NOT**

- Import other widgets, features, adapters, apps, or use-case **values**.
- Get anything except through props or its own declared contract.

Why: widgets type against the domain, so a domain change breaks them at compile time, which is
intended. Getting every behaviour through the contract keeps them testable with a mock provider.

### features — `@nanite/features`

A unit of user value: widgets and components grouped together, with the contexts they need set up.

**MAY**

- Import components, widgets, `lib`, approved UI/styling catalog packages, and **types only** from
  `use-cases`.
- Hold UI state.
- Define custom hooks.
- Declare and consume its own context contract.

**MUST**

- Ensure an ancestor within the feature provides the context contracts of every widget it renders,
  built from its own contract and state.

**MUST NOT**

- Import other features, adapters, apps, or use-case **values**.
- See raw use-case events or call use-cases directly. It calls its actions (`send(text)`) and reads
  state from its contract.

Why: a feature is the boundary an app plugs into. It hides its widgets from the app and its app
from its widgets.

### apps — `apps/<name>`

The different ways to inject the right context into the tree. Each app is one way of wiring the
system together (for example: web, agent harness).

**MAY**

- Import anything.

**MUST**

- Own auth, routing, and app state containers.
- Connect adapters to use-case ports.
- Ensure an ancestor in the app provides the context contract of every feature it renders.
- Expose app state to features **only** through their declared contracts. No feature imports a
  store.

The choice of state library is a catalog decision and is not fixed here.

Why: all knowledge of _which_ implementation is used lives here and nowhere else.

#### Routes, shells and screens

An app that has URLs splits its tree into three parts, all inside the app:

- **Routes** (`src/routes.tsx`): the route table. Each path maps to one screen and one shell.
- **Shells** (`src/shell/`): the persistent chrome rendered around the screens. An app has one or
  more, and the route table chooses the shell for each route. A shell composes features (for
  example, `Navigation`) and provides their contracts, just as a screen does.
- **Screens** (`src/screens/<name>/`): one per route. A screen is where an app composes features
  into a page.

A shell may gate what it renders on app state. Until it can render the screen, it may render
something else in its place, such as a loading screen, a sign-in prompt or Not found. The web app
has two: the Public Shell, which never waits, and the Authed Shell, which renders its screen only
once the
**Session** is signed in, the **Manifest** has loaded, and the Manifest lists the page's **Section**.
Recorded in [ADR 0005](adr/0005-signed-in-pages-wait-for-the-manifest.md).

A screen **MUST**:

- Compose features, and ensure an ancestor provides the context contract of every feature it
  renders: the screen itself, or a shell, route or App above it.
- Turn route params and app state into contract values (`navigate(to)`, `currentUser`, …).

A screen **MUST NOT**:

- Be imported by anything outside its app.
- Import another screen. Shared composition belongs in a feature.

Only routes, shells and screens may import the router.

Why: features are units of value and know nothing about pages. Deciding which features share a
page, which shell it sits in, and wiring them to the URL, is the app's job. The route table already
decides what goes where, so it picks the shell too, and a page needs no guard of its own. Screens
stay inside the app until a second app needs the same ones; only then do they move to their own
package.

### services — `services/<name>`

Server processes that run beside the apps. Recorded in
[ADR 0002](adr/0002-services-are-a-layer-beside-apps.md). There are two:

- the API (`services/api`), which serves notes from Postgres, and is the one service the browser
  calls. It checks the sign-in on every `/v0` route.
- the Assistant service (`services/assistant`), which stores each User's Conversations in its own
  Postgres and runs the model loop. Only the API calls it, adding the User's ID to each Reply
  request. Recorded in
  [ADR 0009](adr/0009-the-assistant-service-stores-each-conversation.md).

The API also reaches **Soren** at `SOREN_URL`, for Search. Soren is not a nanite service: it is the
separate theology service, in its own repo, that holds the corpus and its search. nanite does not
build or start it. Recorded in
[ADR 0010](adr/0010-search-reaches-soren-through-the-api.md); what nanite reads from it is in
[`SOREN_CONTRACT.md`](SOREN_CONTRACT.md).

The Assistant service reaches Soren too, over MCP: it is an MCP client of Soren's MCP server at
`SOREN_MCP_URL`, whose tools let the Assistant search and read the library. With `SOREN_MCP_URL`
unset, the Assistant has no library. Recorded in
[ADR 0012](adr/0012-the-assistant-reads-the-library-through-sorens-mcp-server.md); the contract it
reads is [`SOREN_MCP_CONTRACT.md`](SOREN_MCP_CONTRACT.md).

**MAY**

- Import Node built-ins (`node:*`), read `process`, and use any catalog entry that is not React or UI:
  server and database libraries, and `zod` for what it accepts. Testcontainers is the exception: only
  a service's tests (`services/<name>/test/**`) may import it.
- Own its storage: its database access and its migrations live inside the service.

**MUST**

- Stand alone: hold its own routes, wire schemas, storage and migrations.
- Take its dependencies (database client, logger, the services it calls) as arguments, and hold no
  state of its own between requests.
- Reach another service only over HTTP, at a URL from its own config (the API reads the Assistant
  service's from `ASSISTANT_URL`, and Soren's from `SOREN_URL`; the Assistant service reads Soren's
  MCP server's from `SOREN_MCP_URL`), never through a shared database or an import.
- Be tested at its HTTP seam against a real database (see [`TESTING.md`](TESTING.md)).

**MUST NOT**

- Import any `@nanite/*` package, not even `lib`, or another service.
- Import React or any UI library.
- Be imported by anything at runtime. Only the client adapters' contract tests import it, to run it
  in-process.

Why: a service has no tree, no contracts and no state containers, so the app rules do not fit it.
Standing alone means the client and the service meet only at the wire, where the port and the
contract test pin what each side needs. A package shared by both would couple them at build time
instead. The client's contract test decides which routes exist: it fails when the client uses a route
the service does not offer, and when the service offers one no client uses.

## Event flow

A use-case call and its event stream always take this path:

1. A feature declares a contract (for example, `ChatContract { messages, status }` and
   `ChatActions { send(text), stop() }`) and reads them with `useChat()` and `useChatActions()`.
2. The feature, or one of its widgets through the feature, calls `send(text)`, an action read with
   `useChatActions()`.
3. The app's implementation of `send` runs the use-case (`askAssistant`) with adapters bound to its
   ports (first its synchronous `prepare…` step, if it has one, which answers at once whether the
   action was accepted).
4. The app consumes the event stream and folds each event through the use-case's reducer
   (`chatReducer`) into state it holds.
5. The app provides that state through `ChatContext`, and the feature re-renders from `useChat()`.
   The actions in `ChatActionsContext` keep their identity, so nothing that reads only them
   re-renders.

```
feature ──send()─▶ app ──input, ports──▶ use-case ──events──▶ app
                    ▲                                          │
                    └──── state via ChatContext ◀── reducer ◀──┘
```

Features never see raw events. Apps never interpret events themselves: the reducer in use-cases
defines what each event means.

## Enforcement

- **Package dependencies.** A package lists what it may import in its `package.json`, and only via
  `catalog:`. An import by package name that its `package.json` doesn't list fails Biome's
  `noUndeclaredDependencies` in `pnpm check:lint`. When pnpm hasn't installed that package for the
  importer, it also fails dependency-cruiser's `not-to-unresolvable`. The root's devDependencies
  (`vite`, `vitest`, `prettier` and the like) resolve from every package, so only Biome catches
  those. A relative path into another package's `index.ts` passes both checks. Import a package by
  name.
- **dependency-cruiser** (`.dependency-cruiser.mjs`, run by `pnpm check:deps` inside
  `pnpm code-check`) checks every import rule between packages. A broken rule fails with its name.
  These rules don't run in the editor, so run `pnpm check:deps` before you call a change done. It
  covers:
  - The import matrix, including the rules within a layer: no widget imports another widget, no
    feature another feature, no app another app, and no service another service. Nothing in
    `packages` imports an app.
  - Components may not import `@nanite/use-cases` at all, not even types: they stay
    domain-agnostic.
  - Adapters, widgets and features may import `@nanite/use-cases` only with `import type` or
    `export type`. A value import, a value re-export, `export *`, a side-effect import and a dynamic
    import all fail. `@nanite/use-cases` is a `devDependency` there.
  - Deep imports into another package are forbidden, by package name (`@nanite/x/…`) or by
    relative path. Import the package by name (`@nanite/x`).
  - Apps and packages may not import a service. The client adapters' contract tests
    (`packages/adapters/**/*.contract.test.ts`, `packages/adapters/http/test/**`) are the exception.
  - Services may not import any `@nanite/*` package, not even `lib` (the message says "a service is
    standalone").
  - Only apps may import the router (`wouter`). Every other layer takes navigation through its
    contract or props.
  - Only apps may import TanStack Query (`@tanstack/*`). Features and widgets get loaded data through
    their contract.
  - `@tiptap/*` may be imported only in components, so the editor stays inside one wrapper.
  - `react-markdown` and `remark-gfm` may be imported only in components, so Markdown rendering
    stays inside one wrapper.
  - Within apps and packages, `oidc-client-ts` may be imported only in adapters, so the OIDC client
    stays behind the `Identity` port. Apps build its manager with `createOidcManager` from
    `@nanite/adapters`. Services may use it: `oidc-only-in-adapters` checks apps and packages only.
  - Lib, use-cases, adapters and services may not import React or UI libraries (`react`,
    `react-dom`, `@chakra-ui/*`, `@emotion/*`). Services may not import the router, `@tiptap/*`,
    `react-markdown` or `remark-gfm` either.
  - `hono` and `@hono/*` may be imported only in services, not even in the contract tests. The
    contract tests reach the API through `createApi` from `@nanite/service-api`.
  - `openai` may be imported only in services, not even in the contract tests, so a model
    provider's key stays on the server (`openai-only-in-services`).
  - `@modelcontextprotocol/*` (the MCP SDK) may be imported only in services, not even in the
    contract tests: the Assistant service is the one MCP client (`mcp-sdk-only-in-services`).
  - `postgres` may be imported only in services and the contract tests.
  - Testcontainers (`testcontainers`, `@testcontainers/*`) may be imported only in a service's slow
    tests (`services/*/test/**`, `services/*/vitest.config.ts`) and the contract tests.
  - No import cycles (`no-circular`), and every import resolves (`not-to-unresolvable`). An import
    of a package that isn't installed for the importer fails, usually because its `package.json`
    doesn't list it. "Package dependencies" above says what this doesn't catch.
- **Biome `useImportType` and `useExportType`** catch the two type-only forms dependency-cruiser
  lets through: an inline `import { type X }` and `export { type X } from`. dependency-cruiser
  counts both as type-only, so `@nanite/use-cases` imported or re-exported that way passes it. The
  Biome rules ask for `import type` and `export type` instead, and `pnpm check:lint` fails on their
  warnings.
- **Biome `noNodejsModules`, `noProcessGlobal` and `noProcessEnv`** keep Node out of the browser
  code. Services and tooling config may use Node modules, `process` and `process.env`. The client
  adapters' contract tests may use Node modules.
- **Biome GritQL plugin `.biome/no-adapter-throw.grit`**: a `throw` statement in
  `packages/adapters/**`, outside tests and their support files, fails lint unless a
  `// biome-ignore lint/plugin/no-adapter-throw: <why this is a bug>` comment says why it is a bug.
  It sees only `throw` statements. A `Promise.reject`, a `new Promise` that calls `reject`,
  `signal.throwIfAborted()`, and a library call that throws with no `try` around it all pass it. A
  file-wide `biome-ignore-all` or a plugin-wide `biome-ignore lint/plugin` also silences it. Review
  catches those.
- **Browser code type-checks without Node's types.** Vitest's config pulls in `@types/node`, so
  each browser package (`packages/*`, `apps/web`) has a `tsconfig.source.json` that leaves out the
  tests, test support and `vitest.config.ts`, and its `check:types` runs it. Each one includes
  `typecheck/no-node-globals.ts`, which fails the check if `process` or `Buffer` type-checks there.
  A new browser package needs the same config.
- **`noBarrelFile`** is off for `packages/*/index.ts` and `services/*/index.ts` only: the single
  public entry is a barrel by design.
- **Tests** follow [`TESTING.md`](TESTING.md): each layer is tested at its own contract or port seam.
- **`pnpm code-check`** must pass with no warnings (see [`CODING_WORKFLOW.md`](CODING_WORKFLOW.md)).
