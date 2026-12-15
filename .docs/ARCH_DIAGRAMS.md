# Architecture diagrams

Pictures of the rules in [`ARCHITECTURE.md`](ARCHITECTURE.md). When the two disagree, that document
wins: update these diagrams to match it.

## Layer dependencies

An arrow points from the layer that depends to the layer it depends on. A dashed arrow is
`import type` only: the layer may name domain types but never call domain code. Every client layer
may also import `lib`, and apps may import widgets and components directly; those edges are left
out to keep the picture readable. The browser reaches only the API; the API reaches the Assistant
service at `ASSISTANT_URL`, and Soren, the separate theology service that Search reads, at
`SOREN_URL`. Soren lives in its own repo and is not a nanite service
([ADR 0010](adr/0010-search-reaches-soren-through-the-api.md)).

```mermaid
flowchart TD
    apps["<b>apps</b><br/>apps/&lt;name&gt;<br/>auth, routing, state, wiring"]
    features["<b>features</b><br/>units of user value"]
    widgets["<b>widgets</b><br/>stateful, declare their own context"]
    components["<b>components</b><br/>domain-agnostic React"]
    usecases["<b>use-cases</b><br/>ports, events, reducers<br/>no React, no IO"]
    adapters["<b>adapters</b><br/>http, storage, memory, system"]
    lib["<b>lib</b><br/>shared helpers for every client layer"]

    subgraph network["Over the network, never imported"]
        api["<b>services/api</b><br/>checks the sign-in, Postgres"]
        assistant["<b>services/assistant</b><br/>Conversations, model loop, Postgres"]
    end

    subgraph outside["Outside nanite, its own repo"]
        soren["<b>Soren</b><br/>the corpus and its search"]
    end

    apps -->|"renders; an ancestor provides contract"| features
    features -->|"renders; an ancestor provides contract"| widgets
    widgets -->|composes| components
    apps -->|"runs use-cases, folds events"| usecases
    apps -->|"binds to ports"| adapters

    features -.->|import type| usecases
    widgets -.->|import type| usecases
    adapters -.->|"implements ports (import type)"| usecases

    adapters ==>|HTTP| api
    api ==>|"HTTP, Reply requests"| assistant
    api ==>|"HTTP, at SOREN_URL"| soren

    components --> lib
    usecases --> lib
    adapters --> lib

    classDef domain fill:#fde6ea,stroke:#e4002b,stroke-width:3px,color:#111
    class usecases domain
```

## One use-case call, end to end

A feature never sees a use-case or its events. It calls an action from its `ChatActions`, read with
`useChatActions()`, and re-renders when the app provides new state through `ChatContext`. Its
actions keep their identity, so only new state re-renders it.

```mermaid
sequenceDiagram
    participant F as feature
    participant A as app
    participant U as use-case (askAssistant)
    participant P as adapter
    participant S as service (services/api)
    participant Q as service (services/assistant)
    participant R as reducer (chatReducer)

    F->>A: send(text) via ChatActions
    A->>U: input, ports (after prepare… if it has one)
    U->>P: port call
    P->>S: HTTP request
    opt a Reply request (POST /v0/conversations/:id/replies)
        S->>Q: POST /v0/replies, with the User's ID
        Q-->>S: NDJSON Reply chunks
    end
    S-->>P: HTTP response
    P-->>U: domain value
    loop each event the generator yields
        U-->>A: event
        A->>R: (state, event)
        R-->>A: next state
    end
    A-->>F: state via ChatContext
    Note over F: re-renders from useChat()
```

The use-case never throws: failures arrive as events, so the app reads the stream with `next()` and
no `catch`. The reducer, not the app, decides what each event means.

For a Reply request, the API adds the signed-in User's ID and passes the Assistant service's NDJSON
stream back to the adapter untouched, one `ReplyChunk` per line
([ADR 0009](adr/0009-the-assistant-service-stores-each-conversation.md)).
